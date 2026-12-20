"""Reproducible local release archives. No network, credential or wallet access.

python3 scripts/pack.py                 # submission + source
python3 scripts/pack.py --source-only   # rebuild from a source checkout without MP4
python3 scripts/pack.py --site          # after staging site/ with its source.zip
Append --verify to check existing archives against the current inputs.
"""
import argparse
from contextlib import nullcontext
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import re
import stat
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent.parent
PREFIX = 'bnb-privacy/'
VIDEO = 'demo/Canary.mp4'
SOURCE = 'Canary-source.zip'
BASE = {
    '.gitignore', 'index.html', 'signal.html', 'room.html', 'pilot.html',
    'moderator.html', 'LICENSE', 'README.md', 'package.json', 'package-lock.json',
    'vite.config.js', 'public/canary.svg', 'public/lookout.svg', 'public/THIRD-PARTY.txt',
    'demo/Canary.en.srt', 'demo/Canary.zh.srt',
}
# No recursive walk of the workspace. Operator state and recorded sessions stay local.
FOLDERS = {
    'server': {'.js'}, 'contracts': {'.sol'}, 'src': {'.css', '.js'},
    'test': {'.js'}, 'scripts': {'.js', '.py'}, 'docs': {'.md', '.json', '.png', '.txt'},
    'docs/example': {'.json', '.txt'}, 'docs/screens': {'.png'},
}
SITE = {
    'index.html', 'signal.html', 'moderator.html', 'pilot.html', 'canary.svg',
    'lookout.svg', 'semaphore-5.wasm', 'semaphore-5.zkey', 'LICENSE.txt',
    'THIRD-PARTY.txt', 'source.zip', '_headers',
}
FILM = {'film.html', 'Canary.mp4', 'Canary.en.vtt', 'Canary.zh.vtt'}
EXTRAS = {'404.html', 'poster.png', 'robots.txt', '_redirects'}
BINARY = {'.mp4', '.wasm', '.zkey', '.woff', '.woff2', '.png', '.zip'}
LOCAL_NAMES = re.compile(
    r'(?:^|[-_.])(?:private|wallet|secret|credentials?|registration|signup|login|personal|'
    r'passport|keystore|mnemonic|operator|cookies?|password|seed|emails?|plan|deployment-tx|'
    r'local|temp|tmp|bak|backup|copy|orig)(?:[-_.]|$)', re.I)
PRIVATE_KEYS = set("""
    pkcs8 seed privatekey privatekeyscalar secret invitecode signature mnemonic passphrase
    wallet walletaddress keystore password email firstname lastname fullname realname phone
    accesstoken apikey authtoken refreshtoken sessioncookie
""".split())


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def check_path(name):
    for part in name.split('/'):
        require((name == '.gitignore' or
                 re.fullmatch(r'[A-Za-z0-9_-][A-Za-z0-9._-]*', part))
                and '..' not in part and not part.endswith('.')
                and not re.match(r'^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)', part, re.I),
                'Unportable archive path')
    # The documented, synthetic screenshot is intentionally public.
    require(name == 'docs/screens/signal-private.png' or not LOCAL_NAMES.search(Path(name).name),
            'Review potentially private or temporary filename')


def read_file(path):
    meta = path.lstat()
    require(stat.S_ISREG(meta.st_mode) and meta.st_nlink == 1, 'Expected an unlinked regular file')
    return path.read_bytes()


def check_content(name, data):
    # Guard against common accidental disclosure. Review screenshots and video manually.
    if name.endswith('.png'):
        require(data.startswith(b'\x89PNG\r\n\x1a\n') and data.endswith(b'IEND\xaeB`\x82')
                and b'eXIf' not in data, 'Check PNG contents or metadata in ' + name)
    if name == VIDEO:
        require(data[4:8] == b'ftyp', 'Expected the demo MP4')
    if Path(name).suffix in BINARY:
        return
    text = data.decode('utf8')
    require(not re.search(r'/(?:Users|home)/[^/\s]+/|[a-zA-Z]:\\Users\\[^\\]+\\|'
                          r'-----BEGIN [A-Z ]*PRIVATE KEY-----\s+[A-Za-z0-9+/]|'
                          r'(?:github_pat_|ghp_|npm_)[A-Za-z0-9_]{30,}', text),
            'Unexpected local path or credential in ' + name)
    require(not re.search(r"""\b(?:api[_-]?key|private[_-]?key|mnemonic|seed|secret|pkcs8|password|"""
                          r"""passphrase|invitecode|access[_-]?token)\b["']?\s*[:=]\s*["'][^"'\r\n]{12,}["']""",
                          text, re.I), 'Check embedded credential in ' + name)
    if name.startswith('docs/') or name.endswith(('.srt', '.html')) or name == 'README.md':
        require(not re.search(r'[\w+.-]{1,64}@[\w.-]+\.[a-zA-Z]{2,}', text),
                'Review contact details in ' + name)

    def fields(pairs):
        obj = dict(pairs)
        keys = {re.sub('[^a-z0-9]', '', k.lower()) for k in obj}
        require(len(obj) == len(pairs) and not keys.intersection(PRIVATE_KEYS),
                'Unexpected or duplicate fields in ' + name)
        require(obj.get('mode') != 'witness' and obj.get('format') not in {
            'canary/host/1', 'canary/mix/1', 'canary/sealed/1', 'canary/local-review/v1',
        }, 'Private session material in ' + name)
        if obj.get('format') == 'canary/field-receipt/1':
            require(name == 'docs/example/field-bench.json', 'Unexpected group receipt')
        return obj

    if name.endswith('.json'):
        json.loads(text, object_pairs_hook=fields)


def collect(root, names):
    records = {}
    seen = set()
    for name in sorted(names):
        check_path(name)
        require(name.lower() not in seen, 'Case-insensitive path collision')
        seen.add(name.lower())
        path = root / name
        require(not path.parent.is_symlink(), 'Linked directory')
        data = read_file(path)
        check_content(name, data)
        records[name] = data
    return records


def source_files(root):
    names = set(BASE)
    for folder, suffixes in FOLDERS.items():
        directory = root / folder
        require(not directory.is_symlink(), 'Linked source directory')
        for child in directory.iterdir():
            if child.name.startswith('.') or child.suffix not in suffixes:
                continue
            names.add(folder + '/' + child.name)
    return collect(root, names)


def site_files(root, source):
    folder = root / 'site'
    require(not folder.is_symlink() and not (folder / 'assets').is_symlink(), 'Linked site directory')
    names = {p.name for p in folder.iterdir()} - {'assets', '.DS_Store'}
    require(SITE <= names <= SITE | EXTRAS | FILM, 'Missing or unexpected site root files')
    for child in (folder / 'assets').iterdir():
        if child.name == '.DS_Store':
            continue
        require(child.suffix in {'.css', '.js', '.woff', '.woff2', '.png', '.svg'},
                'Unexpected asset type')
        names.add('assets/' + child.name)
    records = collect(folder, names)
    if (root / VIDEO).exists() or names & FILM:
        require(FILM <= names and records['Canary.mp4'] == read_file(root / VIDEO),
                'Incomplete or outdated film')
        for lang in ('en', 'zh'):
            path = f'Canary.{lang}.vtt'
            reference = source[f'demo/Canary.{lang}.srt']
            require(records[path] == b'WEBVTT\n\n' + re.sub(rb',(?=000\b)', b'.', reference),
                    'Mismatched captions')
    require(max(map(len, records.values())) <= 25 * 1024 * 1024, 'Site file exceeds 25 MiB')
    require(records['source.zip'] == read_file(root / SOURCE), 'Stale source.zip copy')
    require(records['source.zip'] == encode(source, PREFIX), 'Rebuild source.zip with current inputs')
    for name in ('LICENSE.txt', 'THIRD-PARTY.txt', 'canary.svg', 'lookout.svg'):
        require(records[name] == source['LICENSE' if name == 'LICENSE.txt' else 'public/' + name],
                'Stale site file ' + name)
    for kind in ('wasm', 'zkey'):
        value = sha256(records['semaphore-5.' + kind]).hexdigest()
        require(f"{kind}: '{value}'".encode() in source['src/artifacts.js'], 'Unpinned proving file')

    # Check the emitted Vite graph, including dynamic imports and module workers.
    pending = [n for n in names if n.endswith('.html')]
    seen = set()
    while pending:
        entry = pending.pop()
        if entry in seen:
            continue
        require(entry in records, 'Missing site asset ' + entry)
        seen.add(entry)
        if entry.endswith(('.html', '.css', '.js')):
            for ref in re.findall(rb"""["'(](?:\./|/?assets/)([\w-]+\.(?:js|css|woff2?|svg|png))["')]""",
                                  records[entry]):
                pending.append('assets/' + ref.decode('ascii'))
    stale = sorted(n for n in names - seen if n.startswith('assets/'))
    require(not stale and 'assets/canary-signal.js' in seen, 'Check site assets ' + str(stale))
    return records


def manifest(records):
    return ''.join(f'{sha256(data).hexdigest()}  {name}\n'
                   for name, data in sorted(records.items())).encode('ascii')


def members(records):
    return {**records, 'SHA256SUMS': manifest(records)}


def encode(records, prefix):
    buf = BytesIO()
    with ZipFile(buf, 'w') as z:
        for key, raw in sorted(members(records).items()):
            info = ZipInfo(prefix + key)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, raw, compress_type=ZIP_DEFLATED, compresslevel=6)
    data = buf.getvalue()
    verify(data, records, prefix)
    return data


def verify(data, records, prefix):
    expected = members(records)
    with ZipFile(BytesIO(data)) as z:
        require(z.namelist() == [prefix + n for n in sorted(expected)], 'ZIP index mismatch')
        for name, raw in expected.items():
            item = z.getinfo(prefix + name)
            require(item.file_size == len(raw) and item.date_time == (1980, 1, 1, 0, 0, 0)
                    and item.external_attr >> 16 == 0o100644 and z.read(item) == raw,
                    'ZIP payload or metadata mismatch in ' + name)


def package(root, *, site=False, source_only=False, verify_only=False):
    source = source_files(root)
    if site:
        targets = [('Canary-site.zip', site_files(root, source), '')]
    else:
        targets = [(SOURCE, source, PREFIX)]
        if not source_only:
            targets.append(('Canary-submission.zip', {**source, **collect(root, [VIDEO])}, PREFIX))
    with (nullcontext(root) if verify_only else TemporaryDirectory(dir=root, prefix='.pack-')) as tmp:
        results = []
        for name, records, prefix in targets:
            require(not (root / name).is_symlink(), 'Unexpected output symlink')
            path = Path(tmp) / name
            data = encode(records, prefix)
            if not verify_only:
                path.write_bytes(data)
            require(read_file(path) == data, 'Archive differs from current build ' + name)
            results.append((name, len(records) + 1, sha256(data).hexdigest()))
        for name, count, digest in results:
            if not verify_only:
                os.replace(Path(tmp) / name, root / name)
            print(f'{name} · {count} entries · SHA-256 {digest}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--source-only', action='store_true')
    group.add_argument('--site', action='store_true')
    parser.add_argument('--verify', action='store_true', dest='verify_only')
    try:
        package(ROOT, **vars(parser.parse_args()))
    except (ValueError, OSError, BadZipFile) as error:
        raise SystemExit(f'Release check failed: {error}') from None
