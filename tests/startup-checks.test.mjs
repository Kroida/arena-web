import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source = await readFile(new URL('../assets/js/startup-checks.js', import.meta.url));
const {checkBundle} = await import(`data:text/javascript;base64,${source.toString('base64')}`);
const url = new URL('https://example.test/arena_web/private-game/arena.jsdos');
const response = (status, headers = {}) => async () => new Response(null, {status, headers});
test('verifica o bundle por HEAD sem download duplicado', async () => {
  await checkBundle(url, {fetcher: async (target, options) => {
    assert.equal(target, url);
    assert.equal(options.method, 'HEAD');
    assert.equal(options.cache, 'no-cache');
    return new Response(null, {status: 200});
  }});
});
test('explica pacote ausente', async () => {
  await assert.rejects(checkBundle(url, {fetcher: response(404)}), /HTTP 404/);
});
test('explica erro do servidor', async () => {
  await assert.rejects(checkBundle(url, {fetcher: response(503)}), /HTTP 503/);
});
test('rejeita página HTML e arquivo vazio', async () => {
  await assert.rejects(checkBundle(url, {fetcher: response(200, {'Content-Type': 'text/html; charset=utf-8'})}), /pacote válido/);
  await assert.rejects(checkBundle(url, {fetcher: response(200, {'Content-Length': '0'})}), /pacote válido/);
});
test('explica falha de rede', async () => {
  await assert.rejects(checkBundle(url, {fetcher: async () => {throw new TypeError('network');}}), /conexão/);
});
test('interrompe verificação demorada', async () => {
  await assert.rejects(checkBundle(url, {timeoutMs: 10, fetcher: (_, {signal}) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), {once:true}))}), /Tempo limite/);
});
