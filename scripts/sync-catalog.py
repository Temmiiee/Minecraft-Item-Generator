"""Refresh the static catalog from the Mojang release manifest and mcmeta."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha1
import json
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

from catalog import build

MANIFEST = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
REGISTRIES = 'https://raw.githubusercontent.com/misode/mcmeta'


def fetch(url, path, checksum=None):
    run(['curl', '--fail', '--silent', '--show-error', '--location', '--retry', '2',
         '--max-time', '120', url, '-o', str(path)], check=True)
    if checksum and sha1(path.read_bytes()).hexdigest() != checksum:
        raise ValueError(f'Checksum failed for {path.name}')


def fetch_registries(root, version):
    for registry in ('item', 'block'):
        url = f'{REGISTRIES}/{version}-registries/{registry}/data.json'
        fetch(url, root / f'{version}-{registry}.json')


def refresh(root):
    manifest_path = root / 'manifest.json'
    fetch(MANIFEST, manifest_path)
    manifest = json.loads(manifest_path.read_bytes())
    latest = manifest['latest']
    # Select releases from 1.20 onward and only the active 26.x-or-newer preview.
    versions = []
    preview = latest['snapshot']
    if preview != latest['release'] and preview.split('.')[0].isdigit() and int(preview.split('.')[0]) >= 26:
        versions.append(preview)
    for version in manifest['versions']:
        if version['type'] != 'release':
            continue
        versions.append(version['id'])
        if version['id'] == '1.20':
            break

    (root / 'versions.json').write_text(json.dumps(versions), encoding='utf-8')
    version_meta = next(version for version in manifest['versions'] if version['id'] == versions[0])
    client_meta = root / 'client.json'
    fetch(version_meta['url'], client_meta, version_meta['sha1'])
    client = json.loads(client_meta.read_bytes())['downloads']['client']
    with ThreadPoolExecutor(max_workers=10) as executor:
        tasks = [executor.submit(fetch_registries, root, version) for version in versions]
        tasks.append(executor.submit(fetch, client['url'], root / 'client.jar', client['sha1']))
        for task in tasks:
            task.result()
    build(root, Path(__file__).resolve().parents[1] / 'public/assets')


if __name__ == '__main__':
    with TemporaryDirectory(prefix='minecraft-catalog-') as directory:
        refresh(Path(directory))
