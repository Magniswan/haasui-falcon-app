#!/usr/bin/env python3
"""Inspect a Falcon AMR offline; no extraction or third-party modules required."""
import argparse
import hashlib
import json
import re
import struct
import sys
import zipfile
from pathlib import Path


def safe_name(name):
    parts = name.rstrip('/').split('/')
    return bool(name) and not name.startswith('/') and '\\' not in name and ':' not in name and all(
        part not in ('', '.', '..') for part in parts)


def inspect(path, appid=None, version=None, arch=None):
    errors = []
    elfs = []
    with zipfile.ZipFile(path) as archive:
        entries = archive.infolist()
        names = [entry.filename for entry in entries]
        if len(set(names)) != len(names):
            errors.append('Duplicate ZIP paths')
        if any(not safe_name(entry.orig_filename) or not safe_name(entry.filename) for entry in entries):
            errors.append('Unsafe ZIP path')
        if sum(entry.file_size for entry in entries) > 512 * 1024 * 1024:
            raise ValueError('Uncompressed package exceeds 512 MiB inspection limit')
        if any(entry.compress_type not in (0, 8) for entry in entries):
            errors.append('Unexpected ZIP compression method (expected stored/deflate)')
        if errors:
            raise ValueError('; '.join(errors))
        bad_crc = archive.testzip()
        if bad_crc:
            errors.append('CRC mismatch: ' + bad_crc)
        manifest = json.loads(archive.read('manifest.json').decode('utf-8-sig'))
        if not isinstance(manifest, dict):
            raise ValueError('Manifest must be an object')
        if appid is not None and str(manifest.get('appid')) != appid:
            errors.append('AppID mismatch')
        if version is not None and str(manifest.get('version')) != version:
            errors.append('Version mismatch')
        cert = manifest.get('cert')
        if not isinstance(cert, dict):
            raise ValueError('Unsupported/missing manifest.cert object')
        payloads = {e.filename for e in entries if not e.is_dir() and e.filename != 'manifest.json'}
        for name in sorted(set(cert) - payloads):
            errors.append('Certificate has missing/invalid payload: ' + name)
        for name in sorted(payloads):
            data = archive.read(name)
            record = cert.get(name)
            if not isinstance(record, dict):
                errors.append('Missing certificate: ' + name)
            else:
                if type(record.get('size')) is not int or record['size'] != len(data):
                    errors.append('Size mismatch: ' + name)
                digest = record.get('md5')
                if not isinstance(digest, str) or not re.fullmatch(r'[0-9a-fA-F]{32}', digest):
                    errors.append('Invalid MD5 certificate: ' + name)
                elif hashlib.md5(data).hexdigest() != digest.lower():
                    errors.append('MD5 mismatch: ' + name)
            if data.startswith(b'\x7fELF'):
                if len(data) < 20 or data[4] not in (1, 2) or data[5] not in (1, 2):
                    errors.append('Malformed ELF: ' + name)
                    continue
                machine = struct.unpack_from('<H' if data[5] == 1 else '>H', data, 18)[0]
                bits = 32 if data[4] == 1 else 64
                elfs.append({'path': name, 'bits': bits, 'machine': machine,
                             'sha256': hashlib.sha256(data).hexdigest()})
                expected = {'armv7': (32, 40), 'aarch64': (64, 183)}.get(arch)
                if expected and ((bits, machine) != expected or data[5] != 1):
                    errors.append('ELF target mismatch: ' + name)
        if arch and not elfs:
            errors.append('Expected native ELF payload, found none')
    digest = hashlib.sha256()
    with open(path, 'rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(block)
    return {'ok': not errors, 'appid': manifest.get('appid'), 'version': manifest.get('version'),
            'bytes': Path(path).stat().st_size, 'sha256': digest.hexdigest(),
            'payloads': len(payloads), 'elfs': elfs, 'errors': errors,
            'limits': 'No signature, bytecode execution, libc/symbol or device validation'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('amr', type=Path)
    parser.add_argument('--appid')
    parser.add_argument('--version')
    parser.add_argument('--arch', choices=('armv7', 'aarch64'))
    args = parser.parse_args()
    try:
        result = inspect(args.amr, args.appid, args.version, args.arch)
    except (OSError, ValueError, KeyError, RuntimeError, zipfile.BadZipFile) as error:
        result = {'ok': False, 'errors': [str(error)]}
    print(json.dumps(result, ensure_ascii=True, indent=2))
    return 0 if result['ok'] else 1


if __name__ == '__main__':
    sys.exit(main())
