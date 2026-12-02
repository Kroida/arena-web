// O mesmo banco e chave da Fase 2 preservam os saves já gravados.
export const SAVE_KEY = "arena-dosbox-x-v1.changes";
const DB_NAME = "cloudme-heyming-saves";
const STORE = "changes";
const LIMIT = 128 * 1024 * 1024;
const FORMAT = "cloudme-backup-v1";
const BUNDLE_ID = "arena-v1:20a351d200d2e5176a676328fba1f80d1052a3b73e6bd903ee57d8875f16dea4";
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

let dbPromise;

function database() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) {
          request.result.createObjectStore(STORE);
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); dbPromise = null; };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Armazenamento bloqueado por outra aba."));
    }).catch(error => { dbPromise = null; throw error; });
  }
  return dbPromise;
}

// Só confirma a operação quando a transação termina, inclusive em caso de quota.
async function transaction(mode, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = operation(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error ?? request.error ?? new Error("Transação interrompida."));
    tx.onerror = () => reject(tx.error ?? request.error ?? new Error("Falha no armazenamento."));
  });
}

function bytes(data) {
  if (!(data instanceof Uint8Array) && !(data instanceof ArrayBuffer)) {
    throw new Error("Dados de salvamento inválidos.");
  }
  const result = new Uint8Array(data);
  if (!result.length || result.length > LIMIT) throw new Error("Tamanho do save inválido (limite: 128 MiB).");
  return result;
}

export async function readSave(key = SAVE_KEY) {
  const data = await transaction("readonly", store => store.get(key));
  return data == null ? null : bytes(data);
}

export async function writeSave(key, data) {
  const copy = bytes(data);
  await transaction("readwrite", store => store.put(copy, key));
}

export async function deleteSave(key) {
  await transaction("readwrite", store => store.delete(key));
}

// Valida o diretório ZIP e os caminhos antes de aceitar um backup externo.
export function validateZip(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const u16 = offset => view.getUint16(offset, true);
  const u32 = offset => view.getUint32(offset, true);
  const fail = () => { throw new Error("Arquivo de alterações ZIP inválido ou não suportado."); };
  if (data.length < 22) fail();
  let end = data.length - 22;
  const min = Math.max(0, end - 65535);
  while (end >= min && !(u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === data.length)) end--;
  if (end < min || u16(end + 4) || u16(end + 6) || u16(end + 8) !== u16(end + 10)) fail();
  const count = u16(end + 10), offset = u32(end + 16), size = u32(end + 12);
  if (count > 10000 || offset + size !== end) fail();
  let cursor = offset, expanded = 0;
  const names = new Set();
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || u32(cursor) !== 0x02014b50) fail();
    const flags = u16(cursor + 8), method = u16(cursor + 10);
    const compressed = u32(cursor + 20), uncompressed = u32(cursor + 24);
    const nameLength = u16(cursor + 28), extra = u16(cursor + 30), comment = u16(cursor + 32);
    const local = u32(cursor + 42), next = cursor + 46 + nameLength + extra + comment;
    if (next > end || !nameLength || (flags & 1) || ![0, 8].includes(method) || u16(cursor + 34)) fail();
    const nameBytes = data.subarray(cursor + 46, cursor + 46 + nameLength);
    // Caminhos DOS devem ser relativos e não podem escapar do diretório virtual.
    const name = decoder.decode(nameBytes);
    const normalized = name.replace(/^\.\//, "");
    if (!normalized || /[\\:\x00-\x1f]/.test(normalized) || normalized.startsWith("/") || normalized.split("/").includes("..") || names.has(normalized.toLowerCase())) fail();
    names.add(normalized.toLowerCase());
    if (local + 30 > offset || u32(local) !== 0x04034b50 || u16(local + 8) !== method || u16(local + 6) !== flags || u16(local + 26) !== nameLength) fail();
    const start = local + 30 + nameLength + u16(local + 28);
    if (start + compressed > offset || !nameBytes.every((v, j) => v === data[local + 30 + j])) fail();
    expanded += uncompressed;
    if (expanded > 256 * 1024 * 1024) fail();
    cursor = next;
  }
  if (cursor !== end) fail();
}

async function digest(data) {
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
}

// O backup contém o delta já persistido, nunca o bundle original completo.
export async function makeBackup(data) {
  const payload = bytes(data);
  validateZip(payload);
  const header = { format: FORMAT, bundle: BUNDLE_ID, key: SAVE_KEY,
    size: payload.length, sha256: await digest(payload) };
  return new Blob([encoder.encode(JSON.stringify(header) + "\n"), payload], { type: "application/octet-stream" });
}

export async function parseBackup(file) {
  if (!file.size || file.size > LIMIT + 4096) throw new Error("Tamanho do backup inválido.");
  const prefix = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const end = prefix.indexOf(10);
  if (end < 0) throw new Error("Cabeçalho de backup inválido.");
  let header;
  try { header = JSON.parse(decoder.decode(prefix.subarray(0, end))); }
  catch { throw new Error("Cabeçalho de backup inválido."); }
  if (header?.format !== FORMAT || header.bundle !== BUNDLE_ID || header.key !== SAVE_KEY) {
    throw new Error("Backup incompatível com esta versão do Arena.");
  }
  const payload = bytes(await file.slice(end + 1).arrayBuffer());
  if (header.size !== payload.length || header.sha256 !== await digest(payload)) {
    throw new Error("Backup corrompido: tamanho ou checksum incorreto.");
  }
  validateZip(payload);
  return payload;
}

// Bloqueia sessões concorrentes quando Web Locks está disponível.
export async function acquireSaveLock() {
  if (!navigator.locks) return () => {};
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  return new Promise((resolve, reject) => {
    navigator.locks.request(`cloudme:${SAVE_KEY}`, { ifAvailable: true }, async lock => {
      if (!lock) { reject(new Error("Arena aberto em outra aba. Feche-a antes de continuar.")); return; }
      resolve(release);
      await hold;
    }).catch(reject);
  });
}
