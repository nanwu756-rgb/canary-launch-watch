"""Run with python3 -B scripts/pack_test.py. Fixtures stay under the project root."""
from contextlib import redirect_stdout
from hashlib import sha256
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from zipfile import ZipFile
import json
import os
import pack


class ReleaseTest(TestCase):
    def setUp(self):
        temp = TemporaryDirectory(dir=pack.ROOT, prefix='.pack-test-')
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        for folder in pack.FOLDERS:
            (self.root / folder).mkdir()
        for name in pack.BASE:
            self.put(name, b'{}' if name.endswith('.json') else b'')
        self.put(pack.VIDEO, b'\0\0\0\x18ftypisom')
        self.put('src/artifacts.js', '\n'.join(
            f"{kind}: '{sha256(kind.encode()).hexdigest()}'" for kind in ('wasm', 'zkey')
        ).encode())
        self.put('docs/example/public.json', b'{"token":"test","key":"public","mode":"bench"}')

    def put(self, name, data):
        file = self.root / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(data)
        return file

    def build(self, **options):
        with redirect_stdout(StringIO()):
            pack.package(self.root, **options)

    def stage(self):
        self.build(source_only=True)
        for name in pack.SITE:
            self.put('site/' + name, b'')
        self.put('site/film.html', b'film')
        self.put('site/Canary.mp4', (self.root / pack.VIDEO).read_bytes())
        for lang in ('en', 'zh'):
            self.put('site/Canary.' + lang + '.vtt', b'WEBVTT\n\n')
        self.put('site/source.zip', (self.root / pack.SOURCE).read_bytes())
        self.put('site/index.html', b'<script src="/assets/canary-signal.js"></script>')
        self.put('site/assets/canary-signal.js', b'import "./chunk.js"')
        self.put('site/assets/chunk.js', b'export const version=1')
        for kind in ('wasm', 'zkey'):
            self.put('site/semaphore-5.' + kind, kind.encode())

    def test_deterministic_archive_and_manifest(self):
        for path in ('.local/example.json', 'docs/.hidden.json', 'docs/example/tmp.log',
                     'demo/old.mp4', 'public/unused.js', 'docs/unreviewed/tmp.txt'):
            self.put(path, b'ignored')
        self.build()
        self.build(verify_only=True)
        full = self.root / 'Canary-submission.zip'
        first = full.read_bytes()
        os.utime(self.root / 'LICENSE', (1, 1))
        self.build()
        self.assertEqual(first, full.read_bytes())
        with ZipFile(full) as archive, ZipFile(self.root / pack.SOURCE) as source:
            self.assertEqual(set(archive.namelist()) - set(source.namelist()), {pack.PREFIX + pack.VIDEO})
            self.assertFalse(any(archive.read(i) == b'ignored' for i in archive.namelist()))
            for line in archive.read(pack.PREFIX + 'SHA256SUMS').decode().splitlines():
                digest, path = line.split('  ')
                self.assertEqual(sha256(archive.read(pack.PREFIX + path)).hexdigest(), digest)
        (self.root / pack.VIDEO).unlink()
        self.build(source_only=True, verify_only=True)

    def test_path_and_link_checks(self):
        for name in ('docs/a\nb.md', 'docs/a\\b.md', 'docs/a/../b.md', 'docs/.hidden',
                     '/etc/a', 'docs/CON.txt', 'docs/HOST-PRIVATE.json', 'docs/signup.png'):
            with self.subTest(name=name), self.assertRaises(ValueError):
                pack.check_path(name)
        self.put('docs/note.md', b'test')
        with self.assertRaises(ValueError):
            pack.collect(self.root, ['docs/note.md', 'docs/note.md'])
        (self.root / 'docs/evidence.md').symlink_to('../LICENSE')
        with self.assertRaises(ValueError):
            self.build()
        self.assertFalse((self.root / pack.SOURCE).exists())

    def test_credentials_and_private_receipts_fail_closed(self):
        for data in (b'{"member":{"private_key":"x"}}', b'{"mode":"witness"}',
                     b'{"token":"a","token":"b"}', b'{"format":"canary/field-receipt/1"}',
                     json.dumps({'firstName': 'A', 'lastName': 'B'}).encode()):
            with self.subTest(data=data), self.assertRaises(ValueError):
                pack.check_content('docs/example/sample.json', data)
        self.put('.npmrc', b'private machine configuration')
        with self.assertRaises(ValueError):
            pack.check_path('.npmrc')
        self.build()
        for name in (pack.SOURCE, 'Canary-submission.zip'):
            with ZipFile(self.root / name) as z:
                self.assertFalse(any(path.endswith('/.npmrc') for path in z.namelist()))

    def test_site_layout_and_stale_files(self):
        self.stage()
        self.build(site=True)
        self.build(verify_only=True, site=True)
        with ZipFile(self.root / 'Canary-site.zip') as site:
            self.assertIn('index.html', site.namelist())
            self.assertIn('SHA256SUMS', site.namelist())
            self.assertEqual(site.read('source.zip'), (self.root / pack.SOURCE).read_bytes())
        self.put('site/assets/stale.js', b'old')
        with self.assertRaisesRegex(ValueError, 'stale.js'):
            self.build(site=True)
        (self.root / 'site/assets/stale.js').unlink()
        self.put('README.md', b'Updated source')
        with self.assertRaisesRegex(ValueError, 'Rebuild source.zip'):
            self.build(site=True)

    def test_film_matches_release(self):
        self.stage()
        self.put('site/Canary.en.vtt', b'wrong captions')
        with self.assertRaisesRegex(ValueError, 'captions'):
            self.build(site=True)
        self.put('site/Canary.mp4', b'wrong pitch')
        with self.assertRaisesRegex(ValueError, 'film'):
            self.build(site=True)

    def test_asset_chain_and_archive_checks(self):
        self.stage()
        self.put('site/semaphore-5.wasm', b'changed')
        with self.assertRaisesRegex(ValueError, 'proving file'):
            self.build(site=True)
        self.put('site/semaphore-5.wasm', b'wasm')
        (self.root / 'site/assets/chunk.js').unlink()
        with self.assertRaisesRegex(ValueError, 'Missing site asset'):
            self.build(site=True)
        with ZipFile(self.root / pack.SOURCE, 'a') as archive:
            archive.writestr('extra', b'unexpected')
        with self.assertRaisesRegex(ValueError, 'differs'):
            self.build(source_only=True, verify_only=True)


if __name__ == '__main__':
    main()
