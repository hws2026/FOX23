import contextlib
import errno
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('local_launcher248', ROOT / 'start-local.py')
launcher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)


class LocalPackageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='FOX package with spaces ')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def put(self, name, value):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(value, encoding='utf-8')

    def check(self, *required):
        with patch.object(launcher, 'REQUIRED', required):
            return launcher.preflight(self.root)

    def test_complete_package_can_start_from_a_folder_with_spaces(self):
        self.put('index.html', '<script type="module" src="./boot.js?v=247"></script>')
        self.put('boot.js', 'import "./nested/module.js?v=247";')
        self.put('nested/module.js', 'export const ready=true;')
        self.assertEqual(self.check('index.html'), ([], 3))

    def test_missing_transitive_module_is_reported_before_browser_startup(self):
        self.put('boot.js', 'import "./nested/missing.js?v=247";')
        errors, _ = self.check('boot.js')
        self.assertEqual(errors, ['Missing package file: nested/missing.js'])

    def test_case_error_is_reported_even_on_a_case_insensitive_disk(self):
        self.put('boot.js', 'import "./nested/Module.js";')
        self.put('nested/module.js', 'export const ready=true;')
        errors, _ = self.check('boot.js')
        self.assertEqual(errors, ['Filename case mismatch: nested/Module.js (use nested/module.js)'])

    def test_truncated_migration_baseline_is_not_a_successful_check(self):
        self.put('catalog-baseline247.json', '{"version":247,"teams":')
        errors, _ = self.check('catalog-baseline247.json')
        self.assertEqual(len(errors), 1)
        self.assertIn('Cannot read package file catalog-baseline247.json', errors[0])

    def test_catalog_portrait_files_are_checked(self):
        self.put('nfl-2026.json', json.dumps({'teams': [{'roster': [{'photo': 'assets/headshots/nfl-1.png'}]}]}))
        errors, _ = self.check('nfl-2026.json')
        self.assertEqual(errors, ['Missing package file: assets/headshots/nfl-1.png'])

    def test_missing_logo_file_is_checked_from_assignment_manifest(self):
        self.put('broadcast-logos226/assignments.json', json.dumps({'teams': [{'file': 'ATL.png'}]}))
        errors, _ = self.check('broadcast-logos226/assignments.json')
        self.assertEqual(errors, ['Missing package file: broadcast-logos226/teams/ATL.png'])

    def test_reference_outside_package_is_rejected(self):
        self.put('boot.js', 'import "../outside.js";')
        errors, _ = self.check('boot.js')
        self.assertEqual(errors, ['Package reference leaves this folder: boot.js'])

    def test_non_utf8_startup_module_produces_readable_error(self):
        (self.root / 'boot.js').write_bytes(b'\xff\xfe\xfd')
        errors, _ = self.check('boot.js')
        self.assertEqual(len(errors), 1)
        self.assertIn('Cannot read package file boot.js', errors[0])


class LaunchFailureTests(unittest.TestCase):
    def failure(self, error):
        stderr, stdout = io.StringIO(), io.StringIO()
        with patch.object(launcher, 'preflight', return_value=([], 12)), \
                patch.object(launcher, 'make_server', side_effect=error) as make, \
                patch.object(launcher.webbrowser, 'open') as browser, \
                contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
            result = launcher.main([])
        self.assertEqual(result, 1)
        self.assertEqual(make.call_count, 1)
        self.assertEqual(make.call_args.args[1], 5502)
        browser.assert_not_called()
        return stderr.getvalue()

    def test_busy_port_names_the_requested_folder_and_does_not_switch_addresses(self):
        message = self.failure(OSError(errno.EADDRINUSE, 'Address already in use'))
        self.assertIn('Package folder: ' + str(ROOT), message)
        self.assertIn('Port 5502 is already in use', message)
        self.assertIn('different folder', message)
        self.assertIn('Ctrl+C', message)

    def test_permission_error_does_not_tell_user_to_stop_an_unrelated_process(self):
        message = self.failure(OSError(errno.EPERM, 'Operation not permitted'))
        self.assertIn('operating system blocked', message)
        self.assertNotIn('already in use', message)

    def test_windows_busy_port_error_is_recognized(self):
        error = OSError('Only one usage of each socket address is normally permitted')
        error.winerror = 10048
        self.assertIn('Port 5502 is already in use', self.failure(error))


if __name__ == '__main__':
    unittest.main()
