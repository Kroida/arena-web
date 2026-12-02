import { validateZip } from "./save-manager.js";

const SLOT_SIZE = 48;
const SLOT_COUNT = 10;
const CP437 = "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\xa0";
const decodeName = bytes => Array.from(bytes, byte => byte < 128 ? String.fromCharCode(byte) : CP437[byte - 128]).join("");
const pathDecoder = new TextDecoder("utf-8", { fatal: true });
const view = data => new DataView(data.buffer, data.byteOffset, data.byteLength);
const crc32 = data => {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

// Lê o delta ZIP, preservando os bytes comprimidos dos arquivos não alterados.
function readEntries(data) {
  validateZip(data);
  const v = view(data);
  let end = data.length - 22;
  while (v.getUint32(end, true) !== 0x06054b50 || end + 22 + v.getUint16(end + 20, true) !== data.length) end--;
  let pos = v.getUint32(end + 16, true);
  const entries = [];
  for (let i = 0; i < v.getUint16(end + 10, true); i++) {
    const next = pos + 46 + v.getUint16(pos + 28, true) + v.getUint16(pos + 30, true) + v.getUint16(pos + 32, true);
    const central = data.slice(pos, next);
    const c = view(central);
    const name = pathDecoder.decode(central.subarray(46, 46 + c.getUint16(28, true))).replace(/^\.\//, "").toUpperCase();
    const local = c.getUint32(42, true);
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    entries.push({ name, central, local: data.slice(local, start), compressed: data.subarray(start, start + c.getUint32(20, true)) });
    pos = next;
  }
  return entries;
}

const namesFile = entry => entry.name === "ARENA/NAMES.DAT";
const slotFile = (entry, slot) => /^ARENA\/[^/]+$/.test(entry.name) && entry.name.endsWith(`.${String(slot).padStart(2, "0")}`);
const workFile = entry => /^ARENA\/[^/]+\.64$/.test(entry.name);

async function readNames(entries) {
  const entry = entries.find(namesFile);
  if (!entry) {
    if (entries.some(e => Array.from({ length: SLOT_COUNT }, (_, i) => i).some(i => slotFile(e, i)))) {
      throw new Error("Índice de saves ausente. Exporte um backup antes de tentar corrigir os dados.");
    }
    return null;
  }
  const c = view(entry.central);
  if (c.getUint32(24, true) !== SLOT_SIZE * SLOT_COUNT) throw new Error("Índice de saves incompatível.");
  let data;
  if (c.getUint16(10, true) === 0) data = entry.compressed.slice();
  else {
    // Limita a descompressão ao tamanho esperado do índice.
    const reader = new Blob([entry.compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    data = new Uint8Array(SLOT_SIZE * SLOT_COUNT);
    let offset = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (offset + value.length > data.length) throw new Error("Índice de saves incompatível.");
        data.set(value, offset);
        offset += value.length;
      }
      if (offset !== data.length) throw new Error("Índice de saves incompleto.");
    } finally {
      await reader.cancel();
      reader.releaseLock();
    }
  }
  if (data.length !== SLOT_SIZE * SLOT_COUNT || crc32(data) !== c.getUint32(16, true)) throw new Error("Índice de saves corrompido.");
  return data;
}

function slotsFromNames(names) {
  if (!names) return [];
  return Array.from({ length: SLOT_COUNT }, (_, slot) => {
    const record = names.subarray(slot * SLOT_SIZE, (slot + 1) * SLOT_SIZE);
    const end = record.indexOf(0);
    const name = decodeName(end < 0 ? record : record.subarray(0, end)).trim();
    return { slot, name };
  }).filter(({ name }) => name && name.toUpperCase() !== "EMPTY");
}

export async function inspectSaveSlots(data) {
  if (!data) return { slots: [], hasFiles: false };
  const entries = readEntries(data);
  const slots = slotsFromNames(await readNames(entries));
  return { slots, hasFiles: slots.length > 0 || entries.some(entry => workFile(entry) || Array.from({ length: SLOT_COUNT }, (_, i) => i).some(i => slotFile(entry, i))) };
}

export async function listSaveSlots(data) {
  return (await inspectSaveSlots(data)).slots;
}

// Reconstrói o ZIP com os mesmos arquivos restantes e o índice atualizado.
function buildZip(entries, names) {
  const chunks = [], directories = [];
  let offset = 0, size = 0;
  for (const entry of entries) {
    const local = entry.local.slice(), central = entry.central.slice();
    const l = view(local), c = view(central);
    const content = namesFile(entry) ? names : entry.compressed;
    if (namesFile(entry)) {
      c.setUint16(10, 0, true);
      c.setUint32(16, crc32(content), true);
      c.setUint32(20, content.length, true);
      c.setUint32(24, content.length, true);
    }
    // Os tamanhos ficam no cabeçalho; não é necessário um data descriptor.
    c.setUint16(8, c.getUint16(8, true) & ~8, true);
    l.setUint16(6, c.getUint16(8, true), true);
    l.setUint16(8, c.getUint16(10, true), true);
    for (let i = 0; i < 3; i++) l.setUint32(14 + 4 * i, c.getUint32(16 + 4 * i, true), true);
    c.setUint32(42, offset, true);
    chunks.push(local, content);
    directories.push(central);
    offset += local.length + content.length;
    size += central.length;
  }
  const footer = new Uint8Array(22), f = view(footer);
  f.setUint32(0, 0x06054b50, true);
  f.setUint16(8, entries.length, true);
  f.setUint16(10, entries.length, true);
  f.setUint32(12, size, true);
  f.setUint32(16, offset, true);
  const out = new Uint8Array(offset + size + 22);
  let cursor = 0;
  for (const chunk of [...chunks, ...directories, footer]) { out.set(chunk, cursor); cursor += chunk.length; }
  validateZip(out);
  return out;
}

export async function removeSaveSlots(data, slot = null) {
  const entries = readEntries(data);
  const names = await readNames(entries);
  if (slot !== null && (!Number.isInteger(slot) || !slotsFromNames(names).some(s => s.slot === slot))) throw new Error("O save selecionado não está mais disponível.");
  if (names) {
    for (let i = 0; i < SLOT_COUNT; i++) {
      if (slot !== null && i !== slot) continue;
      names.fill(0, i * SLOT_SIZE, (i + 1) * SLOT_SIZE);
      names.set(new TextEncoder().encode("EMPTY"), i * SLOT_SIZE);
    }
  }
  const remaining = entries.filter(entry => slot === null
    ? !workFile(entry) && !Array.from({ length: SLOT_COUNT }, (_, i) => i).some(i => slotFile(entry, i))
    : !slotFile(entry, slot));
  return buildZip(remaining, names);
}
