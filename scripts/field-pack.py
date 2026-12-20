"""Build a private, offline volunteer handout. Explicit allowlist only."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib, json, re, subprocess, sys

root = Path(__file__).resolve().parent.parent
if len(sys.argv) != 2 or not re.fullmatch(r'[A-Za-z0-9_-]{1,45}',sys.argv[1]):
    raise SystemExit('Specify a prepared witness round')
invite = root / '.local/field' / sys.argv[1] / 'invite.json'
if invite.is_symlink() or json.loads(invite.read_bytes())['mode'] != 'witness':
    raise SystemExit('Only a witness invitation may enter the volunteer handout')
subprocess.run(['node','scripts/field-build.js', str(invite)], cwd=root, check=True)
folder = root/'.local/field-kit'
page = (folder/'Canary.html').read_bytes()
checksum = hashlib.sha256(page).hexdigest()
if checksum != (folder/'SHA256.txt').read_text().split()[0]:
    raise SystemExit('Page hash mismatch')
paths = ['LICENSE', 'package.json', 'package-lock.json', 'public/THIRD-PARTY.txt',
         'public/canary.svg', 'public/lookout.svg', 'scripts/field-build.js', 'scripts/artifacts.js',
         'src/field.css', 'docs/bsc-receipt.json', 'docs/real-launch.json', 'docs/census.json']
paths.extend('src/'+x+'.js' for x in ['field-ui','field','field-mail','artifacts','policy','audit',
             'watch','watch-bundle','launch','room-policy','bsc-example','bsc-storage','state-proof'])
paths.extend('docs/example/bsc-'+x+'.json' for x in ['storage','pilot','receipt'])
records={'Canary.html':page,'SHA256.txt':(folder/'SHA256.txt').read_bytes(),
         'READ-ME.txt':(root/'docs/VOLUNTEER.zh.txt').read_bytes(),
         'source/invite.json':invite.read_bytes(),
         'source/REBUILD.txt':b"""Canary field client source (GPL-3.0-only). See LICENSE and public/THIRD-PARTY.txt.
Use Node.js 22.13 or later, npm 10. Run in this folder:
npm ci --ignore-scripts
npm run artifacts
npm run field:build -- invite.json
Find the generated Canary.html and its checksum in .local/field-kit/.
Only the files for the offline client are included. Other scripts in package.json belong to the full application.
No server, account or wallet is needed. First-time dependency downloads use the network.
"""}
for path in paths:
    if (root/path).is_symlink():
        raise SystemExit('Unexpected symlink')
    records['source/'+path]=(root/path).read_bytes()
for name,data in records.items():
    # Match JSON object keys, excluding string literals in bundled ternaries.
    if b'-----BEGIN PRIVATE KEY-----' in data or re.search(rb'[,{]\s*"(?:pkcs8|seed|privateKey|privateKeyScalar|secret|inviteCode|signature)"\s*:',data) or re.search(rb'/(?:Users|home)/[^/\s]+/', data):
        raise SystemExit('Unexpected sensitive field in '+name)
out=root/'Canary-Volunteers.zip'
with ZipFile(out,'w',compression=ZIP_DEFLATED,compresslevel=6) as z:
    for name,data in records.items():
        z.writestr(name,data)
print('Canary-Volunteers.zip',len(records),'items. HTML SHA-256',checksum)
