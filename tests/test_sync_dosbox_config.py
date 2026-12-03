"""Testes de sincronização do dosbox.conf sem usar arquivos reais do jogo."""
import sys
import tempfile
import unittest
from pathlib import Path
from zipfile import ZIP_DEFLATED, BadZipFile, ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from sync_dosbox_config import CONFIG, sync_config


class SyncDosboxConfigTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        root = Path(self.directory.name)
        self.source = root / "dosbox.conf"
        self.bundle = root / "arena.jsdos"
        self.source.write_bytes(b"cycles=fixed 20000\n")
        self.make_bundle()

    def make_bundle(self, config=True, duplicate=False):
        with ZipFile(self.bundle, "w", compression=ZIP_DEFLATED) as archive:
            archive.comment = b"bundle"
            if config:
                archive.writestr(CONFIG, b"cycles=max\n")
            archive.writestr(".jsdos/mapper.txt", b"mapper")
            archive.writestr("ARENA/GLOBAL.BSA", b"game")
            if duplicate:
                archive.writestr("arena/global.bsa", b"duplicate")

    def test_update_preserves_other_entries(self):
        with ZipFile(self.bundle) as original:
            before = {name: original.read(name) for name in original.namelist()}
        self.assertTrue(sync_config(self.source, self.bundle))
        with ZipFile(self.bundle) as updated:
            self.assertEqual(updated.namelist(), list(before))
            self.assertEqual(updated.comment, b"bundle")
            self.assertIsNone(updated.testzip())
            for name, content in before.items():
                self.assertEqual(updated.read(name), self.source.read_bytes()
                                 if name == CONFIG else content)

    def test_already_synchronized_is_noop(self):
        sync_config(self.source, self.bundle)
        before = self.bundle.read_bytes()
        self.assertFalse(sync_config(self.source, self.bundle))
        self.assertEqual(self.bundle.read_bytes(), before)

    def test_missing_configuration_preserves_bundle(self):
        self.make_bundle(config=False)
        before = self.bundle.read_bytes()
        with self.assertRaises(ValueError):
            sync_config(self.source, self.bundle)
        self.assertEqual(self.bundle.read_bytes(), before)

    def test_duplicate_paths_preserve_bundle(self):
        self.make_bundle(duplicate=True)
        before = self.bundle.read_bytes()
        with self.assertRaises(ValueError):
            sync_config(self.source, self.bundle)
        self.assertEqual(self.bundle.read_bytes(), before)

    def test_empty_source_preserves_bundle(self):
        self.source.write_bytes(b"")
        before = self.bundle.read_bytes()
        with self.assertRaises(ValueError):
            sync_config(self.source, self.bundle)
        self.assertEqual(self.bundle.read_bytes(), before)

    def test_corrupted_bundle_is_not_replaced(self):
        self.bundle.write_bytes(b"invalid zip")
        before = self.bundle.read_bytes()
        with self.assertRaises(BadZipFile):
            sync_config(self.source, self.bundle)
        self.assertEqual(self.bundle.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
