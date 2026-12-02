import test from "node:test";
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { listSaveSlots, removeSaveSlots } from "../assets/js/save-slots.js";
import { validateZip, makeBackup, parseBackup } from "../assets/js/save-manager.js";

// Deltas sintéticos: dois slots, arquivos de trabalho e configuração independente.
const fixtures = {"0": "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", "8": "UEsDBBQAAAAIABWLgl3XKJZZHgAAAOABAAAPAAAAQVJFTkEvTkFNRVMuREFUC0ktLklVcGQgFoSA1TsRrd7VNyAkkmjVo+qprR4AUEsDBBQAAAAIABWLgl1X7nGSBwAAAAUAAAARAAAAQVJFTkEvU0FWRUdBTUUuMDBLyywqLgEAUEsDBBQAAAAIABWLgl0wuD0QCQAAAAcAAAARAAAAQVJFTkEvU0FWRUVOR04uMDBLzUvPzEs1BABQSwMEFAAAAAgAFYuCXXxn1lkLAAAACQAAAA4AAABBUkVOQS9JTjAzOC4wMMvMK0ktyswvMgQAUEsDBBQAAAAIABWLgl1pER+2CAAAAAYAAAARAAAAQVJFTkEvU0FWRUdBTUUuMDErTk3Oz0sBAFBLAwQUAAAACAAVi4Jdiuk0iQkAAAAHAAAAEQAAAEFSRU5BL1NBVkVFTkdOLjAxS81Lz8xLNQIAUEsDBBQAAAAIABWLgl2AaE5TBgAAAAQAAAAQAAAAQVJFTkEvQVVUT01BUC42NCvPL8oGAFBLAwQUAAAACAAVi4JdYf60wAYAAAAEAAAADAAAAEFSRU5BL0xPRy42NUtKLE4FAFBLAwQUAAAACAAVi4JdfC+K1AgAAAAGAAAAEQAAAEFSRU5BL0lOU1RBTEwuQ0ZHS87PS8tMBwBQSwECFAMUAAAACAAVi4Jd1yiWWR4AAADgAQAADwAAAAAAAAAAAAAAgAEAAAAAQVJFTkEvTkFNRVMuREFUUEsBAhQDFAAAAAgAFYuCXVfucZIHAAAABQAAABEAAAAAAAAAAAAAAIABSwAAAEFSRU5BL1NBVkVHQU1FLjAwUEsBAhQDFAAAAAgAFYuCXTC4PRAJAAAABwAAABEAAAAAAAAAAAAAAIABgQAAAEFSRU5BL1NBVkVFTkdOLjAwUEsBAhQDFAAAAAgAFYuCXXxn1lkLAAAACQAAAA4AAAAAAAAAAAAAAIABuQAAAEFSRU5BL0lOMDM4LjAwUEsBAhQDFAAAAAgAFYuCXWkRH7YIAAAABgAAABEAAAAAAAAAAAAAAIAB8AAAAEFSRU5BL1NBVkVHQU1FLjAxUEsBAhQDFAAAAAgAFYuCXYrpNIkJAAAABwAAABEAAAAAAAAAAAAAAIABJwEAAEFSRU5BL1NBVkVFTkdOLjAxUEsBAhQDFAAAAAgAFYuCXYBoTlMGAAAABAAAABAAAAAAAAAAAAAAAIABXwEAAEFSRU5BL0FVVE9NQVAuNjRQSwECFAMUAAAACAAVi4JdYf60wAYAAAAEAAAADAAAAAAAAAAAAAAAgAGTAQAAQVJFTkEvTE9HLjY1UEsBAhQDFAAAAAgAFYuCXXwvitQIAAAABgAAABEAAAAAAAAAAAAAAIABwwEAAEFSRU5BL0lOU1RBTEwuQ0ZHUEsFBgAAAAAJAAkALAIAAPoBAAAAAA==", "bad": "UEsDBBQAAAAIABWLgl2Aepn7CQAAAAcAAAAPAAAAQVJFTkEvTkFNRVMuREFUy8wrS8zJTAEAUEsBAhQDFAAAAAgAFYuCXYB6mfsJAAAABwAAAA8AAAAAAAAAAAAAAIABAAAAAEFSRU5BL05BTUVTLkRBVFBLBQYAAAAAAQABAD0AAAA2AAAAAAA="};
const fixture = key => new Uint8Array(Buffer.from(fixtures[key], "base64"));
// Leitor independente dos cabeçalhos locais e da compressão, para verificar a saída.
function contents(data) {
  validateZip(data);
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let offset = 0;
  const files = new Map();
  while (v.getUint32(offset, true) === 0x04034b50) {
    const length = v.getUint16(offset + 26, true);
    const start = offset + 30 + length + v.getUint16(offset + 28, true);
    const size = v.getUint32(offset + 18, true);
    const name = new TextDecoder().decode(data.subarray(offset + 30, offset + 30 + length));
    const raw = data.subarray(start, start + size);
    files.set(name, Buffer.from(v.getUint16(offset + 8, true) === 8 ? inflateRawSync(raw) : raw));
    offset = start + size;
  }
  return files;
}
for (const method of ["0", "8"]) {
  test(`lista os slots (ZIP método ${method})`, async () => {
    assert.deepEqual(await listSaveSlots(fixture(method)), [{slot:0,name:"Teste A"},{slot:1,name:"Teste B"}]);
  });
  test(`exclui somente um slot e preserva os demais arquivos (${method})`, async () => {
    const original = fixture(method);
    const updated = await removeSaveSlots(original, 0);
    assert.deepEqual(await listSaveSlots(updated), [{slot:1,name:"Teste B"}]);
    const before = contents(original), after = contents(updated);
    for (const [path, bytes] of before) {
      if (path.endsWith(".00")) assert.equal(after.has(path), false);
      else if (!path.endsWith("NAMES.DAT")) assert.deepEqual(after.get(path), bytes);
    }
    assert.deepEqual(await parseBackup(await makeBackup(updated)), updated);
    assert.equal((await listSaveSlots(original)).length, 2);
  });
}
test("exclui todos os slots e arquivos de trabalho, sem remover configuração ou .65", async () => {
  const original = fixture("8"), updated = await removeSaveSlots(original);
  assert.deepEqual(await listSaveSlots(updated), []);
  const after = contents(updated), before = contents(original);
  assert.deepEqual([...after.keys()], ["ARENA/NAMES.DAT", "ARENA/LOG.65", "ARENA/INSTALL.CFG"]);
  for (const name of ["ARENA/LOG.65", "ARENA/INSTALL.CFG"]) assert.deepEqual(after.get(name), before.get(name));
});
test("recusa slot inexistente", async () => {
  await assert.rejects(removeSaveSlots(fixture("8"), 9), /não está mais disponível/);
});
test("recusa índice inválido ou ZIP truncado", async () => {
  await assert.rejects(removeSaveSlots(fixture("bad"), 0), /incompatível/);
  await assert.rejects(listSaveSlots(fixture("8").slice(0, 10)), /ZIP/);
});
test("sem delta não há slots", async () => {
  assert.deepEqual(await listSaveSlots(null), []);
});
