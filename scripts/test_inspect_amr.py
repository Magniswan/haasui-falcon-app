"""Behavioral fixtures for the standalone inspector: python test_inspect_amr.py."""
import hashlib
import json
import struct
import tempfile
import unittest
import zipfile
from pathlib import Path

from inspect_amr import inspect


class InspectorTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / 'fixture.amr'

    def package(self, payloads=None, edit=None):
        payloads = payloads or {'app.js.bin': b'fixture-bytecode-placeholder'}
        cert = {name: {'size': len(data), 'md5': hashlib.md5(data).hexdigest()}
                for name, data in payloads.items()}
        manifest = {'appid': '8000000000000001', 'version': '1.0.0', 'cert': cert}
        if edit:
            edit(manifest)
        with zipfile.ZipFile(self.path, 'w', zipfile.ZIP_DEFLATED) as archive:
            archive.writestr('manifest.json', json.dumps(manifest))
            for name, data in payloads.items():
                info = zipfile.ZipInfo(name)
                info.filename = name  # Preserve malformed paths on Windows for rejection tests.
                archive.writestr(info, data)

    def test_valid_payload_and_identity(self):
        self.package()
        result = inspect(self.path, appid='8000000000000001', version='1.0.0')
        self.assertTrue(result['ok'])
        self.assertEqual(result['sha256'], hashlib.sha256(self.path.read_bytes()).hexdigest())
        self.assertFalse(inspect(self.path, version='2.0.0')['ok'])

    def test_forged_digest_is_rejected(self):
        self.package(edit=lambda m: m['cert']['app.js.bin'].update(md5='0' * 32))
        self.assertIn('MD5 mismatch: app.js.bin', inspect(self.path)['errors'])

    def test_missing_certificate_is_rejected(self):
        self.package(edit=lambda m: m['cert'].clear())
        self.assertFalse(inspect(self.path)['ok'])

    def test_wrong_size_is_rejected(self):
        self.package(edit=lambda m: m['cert']['app.js.bin'].update(size=999))
        self.assertFalse(inspect(self.path)['ok'])

    def test_missing_payload_is_rejected(self):
        self.package(edit=lambda m: m['cert'].update({'missing.bin': {'size': 0, 'md5': '0' * 32}}))
        self.assertFalse(inspect(self.path)['ok'])

    def test_unsafe_paths_are_rejected_without_extracting(self):
        for name in ('../outside', '/absolute', 'libs/../outside', 'C:/outside', 'a\\b'):
            with self.subTest(name=name):
                self.package({name: b'x'})
                with self.assertRaisesRegex(ValueError, 'Unsafe ZIP path'):
                    inspect(self.path)

    def test_native_target_mismatch_is_rejected(self):
        elf = bytearray(64)
        elf[:6] = b'\x7fELF\x02\x01'
        struct.pack_into('<H', elf, 18, 183)
        self.package({'libs/libjsapi_myplugin.so': bytes(elf)})
        self.assertTrue(inspect(self.path, arch='aarch64')['ok'])
        self.assertFalse(inspect(self.path, arch='armv7')['ok'])

    def test_native_requirement_rejects_pure_js(self):
        self.package()
        self.assertFalse(inspect(self.path, arch='aarch64')['ok'])


if __name__ == '__main__':
    unittest.main()
