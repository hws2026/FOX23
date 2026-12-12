import importlib.util
import io
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import Mock, patch
import zipfile


ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('package_local248', ROOT / 'scripts/package-local248.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class PackageBuilderTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def fixture(self):
        folder = self.root / 'FOX23-UPDATE-248'
        folder.mkdir()
        (folder / 'Start Local Show.command').write_text('#!/bin/sh\nexit 0\n')
        (folder / 'Start Local Show.command').chmod(0o755)
        (folder / 'runtime-worker.js').write_text('/* bundled runtime */\n')
        return folder

    def test_staged_export_keeps_runtime_assets_and_new_tests(self):
        data = io.BytesIO()
        files = {'assets/headshots/new.png': b'portrait',
                 'motion-audit248.js': b'harness',
                 'tests/new-test.mjs': b'test',
                 'Start Local Show.command': b'launcher',
                 '.DS_Store': b'finder', '.vscode/settings.json': b'editor'}
        with tarfile.open(fileobj=data, mode='w') as archive:
            for name, blob in files.items():
                entry = tarfile.TarInfo(name)
                entry.size = len(blob)
                entry.mode = 0o755 if name.endswith('.command') else 0o644
                archive.addfile(entry, io.BytesIO(blob))
        data.seek(0)
        process = Mock(stdout=data)
        process.wait.return_value = 0
        with patch.object(builder, 'git', side_effect=['', 'base-commit', 'staged-tree']), \
                patch.object(builder.subprocess, 'Popen', return_value=process) as popen:
            self.assertEqual(builder.export_index(ROOT, self.root), ('base-commit', 'staged-tree'))
        self.assertIn('staged-tree', popen.call_args.args[0])
        actual = {p.relative_to(self.root).as_posix() for p in self.root.rglob('*') if p.is_file()}
        self.assertEqual(actual, set(files) - {'.DS_Store', '.vscode/settings.json'})
        self.assertTrue((self.root / 'Start Local Show.command').stat().st_mode & 0o111)

    def test_unstaged_tracked_edits_are_not_silently_omitted(self):
        with patch.object(builder, 'git', return_value='runtime-worker.js'), \
                patch.object(builder.subprocess, 'Popen') as popen:
            with self.assertRaisesRegex(ValueError, 'Stage the intended changes'):
                builder.export_index(ROOT, self.root)
            popen.assert_not_called()

    def test_verified_zip_contains_manifest_and_preserves_mac_launch_mode(self):
        folder = self.fixture()
        name, manifest = builder.write_manifest(folder, 248, 'commit', 'tree')
        target = self.root / 'test.zip'
        builder.write_and_verify_zip(folder, target, name, manifest)
        with zipfile.ZipFile(target) as archive:
            self.assertEqual(len(archive.namelist()), 3)
            self.assertIn(folder.name + '/' + name, archive.namelist())

    def test_changed_file_after_hashing_is_rejected(self):
        folder = self.fixture()
        name, manifest = builder.write_manifest(folder, 248, 'commit', 'tree')
        (folder / 'runtime-worker.js').write_text('changed after manifest')
        with self.assertRaisesRegex(ValueError, 'ZIP hash mismatch'):
            builder.write_and_verify_zip(folder, self.root / 'bad.zip', name, manifest)

    def test_existing_zip_is_not_overwritten(self):
        folder = self.fixture()
        name, manifest = builder.write_manifest(folder, 248, 'commit', 'tree')
        target = self.root / 'existing.zip'
        target.write_bytes(b'keep this file')
        with self.assertRaises(FileExistsError):
            builder.write_and_verify_zip(folder, target, name, manifest)
        self.assertEqual(target.read_bytes(), b'keep this file')

    def test_archive_paths_cannot_escape_package(self):
        for name in ['../outside', '/outside', 'assets/../../outside', '..\\outside']:
            with self.assertRaisesRegex(ValueError, 'Unsafe archive path'):
                builder.included(name)


if __name__ == '__main__':
    unittest.main()
