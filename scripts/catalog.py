"""Build the site catalog from versioned mcmeta registries and a Mojang client JAR."""
import argparse
from io import BytesIO
import json
from pathlib import Path
import re
from zipfile import ZipFile

from PIL import Image

ASSETS = 'assets/minecraft/'
UNOBTAINABLE = {
    'barrier', 'bedrock', 'budding_amethyst', 'chain_command_block', 'chorus_plant',
    'command_block', 'command_block_minecart', 'debug_stick', 'dirt_path',
    'end_portal_frame', 'farmland', 'frogspawn', 'jigsaw', 'knowledge_book',
    'light', 'petrified_oak_slab', 'player_head', 'reinforced_deepslate',
    'repeating_command_block', 'spawner', 'structure_block', 'structure_void',
    'suspicious_gravel', 'suspicious_sand', 'test_block', 'test_instance_block',
    'trial_spawner', 'vault',
}


def get_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def read_asset(archive, path):
    try:
        return archive.read(ASSETS + path)
    except KeyError:
        return None


def model_textures(archive, model, seen):
    model = model.removeprefix('minecraft:')
    if model in seen:
        return {}
    raw = read_asset(archive, f'models/{model}.json')
    if not raw:
        return {}
    data = json.loads(raw)
    parent = data.get('parent')
    inherited = model_textures(archive, parent, seen | {model}) if parent else {}
    return inherited | data.get('textures', {})


def referenced_models(node):
    if isinstance(node, dict):
        model = node.get('model')
        if isinstance(model, str):
            yield model
        for child in node.values():
            yield from referenced_models(child)
    elif isinstance(node, list):
        for child in node:
            yield from referenced_models(child)


def texture(archive, item):
    paths = [f'item/{item}', f'block/{item}']
    definition = read_asset(archive, f'items/{item}.json')
    model_paths = [*paths, *referenced_models(json.loads(definition))] if definition else paths[:]
    for model in dict.fromkeys(model_paths):
        textures = model_textures(archive, model, set())
        for key in ('layer0', 'all', 'side', 'top', 'end', 'texture', 'particle'):
            value = textures.get(key, '')
            seen = set()
            while isinstance(value, str) and value.startswith('#') and value not in seen:
                seen.add(value)
                value = textures.get(value[1:], '')
            if isinstance(value, dict):
                value = value.get('sprite', '')
            if value and not value.startswith('#'):
                paths.append(value.removeprefix('minecraft:'))
    for path in dict.fromkeys(paths):
        raw = read_asset(archive, f'textures/{path}.png')
        if raw:
            image = Image.open(BytesIO(raw)).convert('RGBA')
            # Animated Minecraft textures store frames vertically.
            if read_asset(archive, f'textures/{path}.png.mcmeta') and image.height >= image.width:
                image = image.crop((0, 0, image.width, image.width))
            image.thumbnail((16, 16), Image.Resampling.NEAREST)
            return image
    return None


def spans(indices):
    result = []
    for index in indices:
        if result and result[-1][1] == index - 1:
            result[-1][1] = index
        else:
            result.append([index, index])
    return result


def build(source, target):
    versions = get_json(source / 'versions.json')
    item_sets = [set(get_json(source / f'{v}-item.json')) - {'air'} for v in versions]
    blocks = set.union(*(set(get_json(source / f'{v}-block.json')) for v in versions))
    items = sorted(set.union(*item_sets))
    atlas = Image.new('RGBA', (512, 16 * ((len(items) + 31) // 32)))
    rows = []
    with ZipFile(source / 'client.jar') as archive:
        names = json.loads(archive.read(ASSETS + 'lang/en_us.json'))
        for index, item in enumerate(items):
            name = names.get(f'item.minecraft.{item}') or names.get(f'block.minecraft.{item}')
            name = name or item.replace('_', ' ').title()
            obtainable = item not in UNOBTAINABLE and not re.search(r'(^infested_|_spawn_egg$)', item)
            image = texture(archive, item)
            icon = index if image else -1
            if image:
                atlas.paste(image, ((index % 32) * 16 + (16 - image.width) // 2,
                                    (index // 32) * 16 + (16 - image.height) // 2))
            indices = [i for i, registry in enumerate(item_sets) if item in registry]
            flags = int(item in blocks) | (int(obtainable) << 1)
            row = [item, name, flags, icon]
            if len(indices) != len(versions):
                row.append(spans(indices))
            rows.append(row)
    target.mkdir(parents=True, exist_ok=True)
    (target / 'catalog.json').write_text(
        json.dumps({'versions': versions, 'items': rows}, ensure_ascii=False, separators=(',', ':')) + '\n',
        encoding='utf-8',
    )
    atlas.save(target / 'items.webp', lossless=True, method=6)
    print(f'{len(versions)} versions, {len(items)} unique IDs, {sum(row[3] >= 0 for row in rows)} sprites')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--target', type=Path, default=Path('public/assets'))
    args = parser.parse_args()
    build(args.source, args.target)
