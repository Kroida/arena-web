// Testes do formato de backup, sem dependências externas.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const code = await readFile(new URL("../assets/js/save-manager.js", import.meta.url));
const m = await import(`data:text/javascript;base64,${code.toString("base64")}`);
const valid = Uint8Array.from(Buffer.from("UEsDBBQAAAAIAOMGgV3uQOUFCQAAAAcAAAARAAAAQVJFTkEvU0FWRUdBTUUuMDBLy6woKS1KBQBQSwECFAMUAAAACADjBoFd7kDlBQkAAAAHAAAAEQAAAAAAAAAAAAAAgAEAAAAAQVJFTkEvU0FWRUdBTUUuMDBQSwUGAAAAAAEAAQA/AAAAOAAAAAAA", "base64"));
const unsafe = Uint8Array.from(Buffer.from("UEsDBBQAAAAAAOMGgV2Aepn7BwAAAAcAAAAJAAAALi4vZXNjYXBlaW52YWxpZFBLAQIUAxQAAAAAAOMGgV2Aepn7BwAAAAcAAAAJAAAAAAAAAAAAAACAAQAAAAAuLi9lc2NhcGVQSwUGAAAAAAEAAQA3AAAALgAAAAAA", "base64"));

test("backup mantém os bytes originais", async () => {
  assert.deepEqual(await m.parseBackup(await m.makeBackup(valid)), valid);
});
test("rejeita arquivo sem cabeçalho", async () => {
  await assert.rejects(m.parseBackup(new Blob([valid])), /Cabeçalho|incompatível/);
});
test("rejeita alteração de conteúdo", async () => {
  const raw = new Uint8Array(await (await m.makeBackup(valid)).arrayBuffer());
  raw[raw.length - 1] ^= 1;
  await assert.rejects(m.parseBackup(new Blob([raw])), /checksum/);
});
test("rejeita outra versão do bundle", async () => {
  const blob = await m.makeBackup(valid);
  const raw = new Uint8Array(await blob.arrayBuffer());
  const end = raw.indexOf(10);
  const header = JSON.parse(new TextDecoder().decode(raw.slice(0,end)));
  header.bundle = "outro";
  await assert.rejects(m.parseBackup(new Blob([JSON.stringify(header)+"\n",raw.slice(end+1)])), /incompatível/);
});
test("rejeita ZIP truncado e caminho inseguro", async () => {
  await assert.rejects(m.makeBackup(valid.slice(0, 30)), /ZIP/);
  await assert.rejects(m.makeBackup(unsafe), /ZIP/);
});
test("rejeita delta vazio antes de gravar", async () => {
  await assert.rejects(m.writeSave(m.SAVE_KEY, new Uint8Array()), /Tamanho/);
});
// Simula uma transação IDB para verificar que o sucesso aguarda o commit.
test("aguarda commit e conserva dados em falha simulada", async () => {
  const values = new Map();
  let fail = false;
  const db = { transaction() {
    const tx = {};
    tx.objectStore = () => ({
      get(key) {const req = {result:values.get(key)};queueMicrotask(()=>tx.oncomplete());return req;},
      put(data,key) {const req = {};queueMicrotask(()=>{if(fail){tx.error=new Error("Quota simulada");tx.onabort();}else{values.set(key,data);tx.oncomplete();}});return req;},
      delete(key) {const req={};queueMicrotask(()=>{values.delete(key);tx.oncomplete();});return req;},
    });
    return tx;
  }};
  globalThis.indexedDB = {open(){const request={result:db};queueMicrotask(()=>request.onsuccess());return request;}};
  assert.equal(await m.readSave(), null);
  await m.writeSave(m.SAVE_KEY, valid);
  assert.deepEqual(await m.readSave(), valid);
  fail = true;
  await assert.rejects(m.writeSave(m.SAVE_KEY, unsafe), /Quota simulada/);
  assert.deepEqual(await m.readSave(), valid);
  await m.deleteSave(m.SAVE_KEY);
  assert.equal(await m.readSave(), null);
});
