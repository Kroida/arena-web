// Exercita o worker com APIs simuladas, sem depender de um navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const source = await readFile(new URL('../coi-sw.js', import.meta.url), 'utf8');
const scope = 'https://example.test/arena_web/';
function setup(response) {
  const handlers = {};
  const calls = [];
  vm.runInNewContext(source, {
    self: {location: {origin: 'https://example.test'}, registration: {scope},
      addEventListener: (name, fn) => {handlers[name] = fn;}, clients: {claim: async () => {}}},
    URL, Headers, Response, fetch: async (request, options) => {calls.push(options); return response;},
  });
  return {calls, handlers, request(path, method='GET') {
    let result;
    handlers.fetch({request: {url: new URL(path, scope).href, method, cache: 'default', mode: 'cors'}, respondWith: p => {result = p;}});
    return result;
  }};
}
test('revalida arquivos e preserva isolamento e conteúdo', async () => {
  const worker = setup(new Response('conteúdo', {headers:{'Content-Type':'text/javascript'}}));
  const response = await worker.request('assets/js/app.js');
  assert.equal(worker.calls[0].cache, 'no-cache');
  assert.equal(response.headers.get('Cross-Origin-Opener-Policy'), 'same-origin');
  assert.equal(response.headers.get('Cross-Origin-Embedder-Policy'), 'require-corp');
  assert.equal(await response.text(), 'conteúdo');
});
test('runtime fixado mantém cache HTTP padrão', async () => {
  const worker = setup(new Response('runtime'));
  await worker.request('vendor/js-dos-8.5.4/js-dos.js');
  assert.equal(worker.calls[0].cache, undefined);
});
test('não intercepta outras aplicações, origens ou POST', () => {
  const worker = setup(new Response('ok'));
  assert.equal(worker.request('/outro/app.js'), undefined);
  assert.equal(worker.request('https://outro.test/app.js'), undefined);
  assert.equal(worker.request('app.js', 'POST'), undefined);
});
test('HEAD e resposta 304 não recebem corpo', async () => {
  const head = await setup(new Response(null)).request('private-game/arena.jsdos','HEAD');
  assert.equal(head.body, null);
  const cached = await setup(new Response(null,{status:304})).request('index.html');
  assert.equal(cached.status,304);
  assert.equal(cached.body,null);
});
test('não força a ativação imediata de nova versão', () => {
  const worker = setup(new Response('ok'));
  assert.equal(worker.handlers.install, undefined);
});
