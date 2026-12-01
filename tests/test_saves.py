"""Testes locais com Chromium/Playwright e player simulado, sem acessar a CDN."""
import io
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import unittest
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:8765/'


def delta(content=b'novo progresso'):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(zipfile.ZipInfo('ARENA/SAVEGAME.00'), content)
    return list(buf.getvalue())


MOCK = '''window.Dos = (element, options) => {
  window.options = options;
  (async () => {
    window.loaded = await options.fsChanges.pull(await options.fsChanges.urlToKey(options.url));
    options.onEvent('ci-ready', {sendKeyEvent() {}});
  })();
  return {getVersion: () => ['mock', 'mock'], setFullScreen() {}};
};'''


class MockHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in ("/vendor/js-dos-8.5.4/js-dos.js", "/vendor/js-dos-8.5.4/js-dos.css"):
            is_js = path.endswith(".js")
            body = MOCK.encode() if is_js else b"/* mock */"
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript" if is_js else "text/css")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()


class SavesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(('127.0.0.1', 8765), MockHandler)
        cls.thread = Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(executable_path='/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None, args=['--no-sandbox'])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def context(self):
        context = self.browser.new_context(accept_downloads=True)
        self.addCleanup(context.close)
        return context

    def page(self, context=None):
        page = (context or self.context()).new_page()
        page.goto(URL)
        expect(page.locator('#start-arena')).to_be_enabled(timeout=20000)
        self.assertTrue(page.evaluate('window.crossOriginIsolated'))
        return page

    def start(self, page):
        page.locator('#start-arena').click()
        expect(page.locator('#app-status')).to_have_text('DOSBox-X iniciado.')

    def write(self, page, payload):
        page.evaluate('async data => options.fsChanges.push(await options.fsChanges.urlToKey(options.url), new Uint8Array(data))', payload)
        expect(page.locator('#save-status')).to_contain_text('Save local gravado')

    def read(self, page):
        return page.evaluate('async () => {const m=await import("./assets/js/save-manager.js"); const x=await m.readSave(); return x ? Array.from(x) : null;}')

    def test_persist_reload_and_isolation(self):
        context = self.context()
        page = self.page(context)
        self.start(page)
        self.assertIsNone(page.evaluate('window.loaded'))
        self.write(page, delta())
        page.close()
        page = self.page(context)
        self.start(page)
        self.assertEqual(page.evaluate('Array.from(window.loaded)'), delta())
        other = self.page()
        self.start(other)
        self.assertIsNone(other.evaluate('window.loaded'))

    def test_export_import_and_invalid_backup(self):
        page = self.page()
        self.start(page)
        self.write(page, delta())
        with page.expect_download() as download:
            page.locator('#export-save').click()
        payload = Path(download.value.path()).read_bytes()
        target = self.page()
        target.locator('#backup-file').set_input_files({'name':'backup.cloudme-save','mimeType':'application/octet-stream','buffer':payload})
        expect(target.locator('#save-status')).to_contain_text('Backup importado')
        self.assertEqual(self.read(target), delta())
        target.locator('#backup-file').set_input_files({'name':'invalid.cloudme-save','mimeType':'application/octet-stream','buffer':payload[:-1]+bytes([payload[-1]^1])})
        expect(target.locator('#save-status')).to_contain_text('Importação não realizada')
        self.assertEqual(self.read(target), delta())
        target.on('dialog', lambda d: d.dismiss())
        target.locator('#backup-file').set_input_files({'name':'backup.cloudme-save','mimeType':'application/octet-stream','buffer':payload})
        expect(target.locator('#save-status')).to_contain_text('Importação cancelada')
        self.assertEqual(self.read(target), delta())
        self.start(target)
        self.assertEqual(target.evaluate('Array.from(window.loaded)'), delta())
        expect(target.locator('#import-save')).to_be_disabled()

    def test_write_failure_does_not_replace_save(self):
        page = self.page()
        self.start(page)
        self.write(page, delta())
        result = page.evaluate('async () => {try {await options.fsChanges.push("arena-dosbox-x-v1.changes", new Uint8Array());return false;} catch {return true;}}')
        self.assertTrue(result)
        expect(page.locator('#save-status')).to_contain_text('Falha ao gravar')
        self.assertEqual(self.read(page), delta())

    def test_lock_blocks_second_tab(self):
        context = self.context()
        first = self.page(context)
        self.start(first)
        second = self.page(context)
        second.locator('#start-arena').click()
        expect(second.locator('#app-status')).to_contain_text('outra aba')
        first.close()
        self.start(second)

    def test_legacy_storage(self):
        page = self.page()
        # Mesmo banco, store e chave que a integração da Fase 2.
        page.evaluate('''data => new Promise((resolve,reject) => {const request=indexedDB.open("cloudme-heyming-saves",1);request.onsuccess=()=>{const tx=request.result.transaction("changes","readwrite");tx.objectStore("changes").put(new Uint8Array(data),"arena-dosbox-x-v1.changes");tx.oncomplete=()=>{request.result.close();resolve();};tx.onerror=()=>reject(tx.error);};request.onerror=()=>reject(request.error);})''', delta(b'legado'))
        page.reload()
        expect(page.locator('#start-arena')).to_be_enabled(timeout=20000)
        self.start(page)
        self.assertEqual(page.evaluate('Array.from(window.loaded)'), delta(b'legado'))

    def test_rejects_unsafe_zip_paths(self):
        page = self.page()
        b = io.BytesIO()
        with zipfile.ZipFile(b, 'w') as archive:
            archive.writestr('../outside', b'invalid')
        result = page.evaluate('''async data => {const m=await import("./assets/js/save-manager.js"); try {await m.makeBackup(new Uint8Array(data)); return false;} catch {return true;}}''', list(b.getvalue()))
        self.assertTrue(result)


if __name__ == '__main__':
    unittest.main(verbosity=2)
