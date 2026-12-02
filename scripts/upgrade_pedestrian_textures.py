"""Upgrade the near-crowd character atlases without touching geometry.

The crowd GLBs were exported with 1K base color and 512 normal/metal-rough
maps to keep the single-file build small.  The original Grab3D rigged files
are 2K; this script swaps the embedded image payloads in the existing GLB
container so the 40k meshes, skeletons, walk clips and UVs stay byte-for-byte
identical.  Output is written as ``*-hi.glb`` so the previous exports remain
available as a fallback.

Usage:
  python scripts/upgrade_pedestrian_textures.py --source-dir <rigged-glb-dir>
"""
from __future__ import annotations

import argparse
import io
import json
import struct
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSET_DIR = ROOT / 'assets' / 'models' / 'pedestrians'

# runtime key -> original Grab3D rigged file
SOURCES = {
    'casual-man': 'man-rigged.glb',
    'businessman': 'businessman-rigged.glb',
    'hoodie-teen': 'hoodie-teen-rigged.glb',
    'construction-worker': 'construction-worker-rigged.glb',
    'casual-woman': 'woman-rigged.glb',
    'female-athlete': 'female-athlete-rigged.glb',
    'elderly-woman': 'elderly-woman-rigged.glb',
    'nurse': 'nurse-rigged.glb',
    'teen-boy': 'teen-character-rigged.glb',
}
# base remains 2K; normal at 1K and metal/rough at 512 is enough at 1.8 m.
TARGET = {'base': 2048, 'normal': 1024, 'mr': 512}


def read_glb(path: Path):
    data = path.read_bytes()
    json_len, json_type = struct.unpack_from('<I4s', data, 12)
    assert json_type == b'JSON'
    gltf = json.loads(data[20:20 + json_len])
    bin_off = 20 + json_len
    bin_len, bin_type = struct.unpack_from('<I4s', data, bin_off)
    assert bin_type == b'BIN\0'
    return gltf, data[bin_off + 8:bin_off + 8 + bin_len]


def image_bytes(gltf, binary, source_index):
    view = gltf['bufferViews'][gltf['images'][source_index]['bufferView']]
    start = view.get('byteOffset', 0)
    return binary[start:start + view['byteLength']]


def material_sources(gltf):
    mat = gltf['materials'][0]
    pbr = mat['pbrMetallicRoughness']
    return {
        'base': gltf['textures'][pbr['baseColorTexture']['index']]['source'],
        'normal': gltf['textures'][mat['normalTexture']['index']]['source'],
        'mr': gltf['textures'][pbr['metallicRoughnessTexture']['index']]['source'],
    }


def encode_resized(blob: bytes, size: int, fmt: str) -> bytes:
    image = Image.open(io.BytesIO(blob)).convert('RGB')
    if image.size != (size, size):
        image = image.resize((size, size), Image.Resampling.LANCZOS)
    out = io.BytesIO()
    if fmt == 'webp':
        image.save(out, format='WEBP', quality=88, method=6)
    else:
        image.save(out, format='JPEG', quality=90, optimize=True, subsampling=1)
    return out.getvalue()


def build_one(key: str, source_dir: Path, fmt: str):
    src = source_dir / SOURCES[key]
    if not src.exists():
        raise FileNotFoundError(src)
    current = ASSET_DIR / f'{key}.glb'
    gold, gbin = read_glb(current)
    ogltf, obin = read_glb(src)
    o_sources = material_sources(ogltf)
    replacements = {}
    for role, source_index in o_sources.items():
        replacements[role] = encode_resized(image_bytes(ogltf, obin, source_index), TARGET[role], fmt)
    current_sources = material_sources(gold)
    image_views = {
        gold['images'][source_index]['bufferView']: role
        for role, source_index in current_sources.items()
    }
    new_bin = bytearray()
    new_views = []
    for view_index, view in enumerate(gold['bufferViews']):
        start = view.get('byteOffset', 0)
        old = gbin[start:start + view['byteLength']]
        role = image_views.get(view_index)
        payload = replacements[role] if role else old
        new_bin.extend(b'\0' * ((-len(new_bin)) % 4))
        nv = dict(view)
        nv['byteOffset'] = len(new_bin)
        nv['byteLength'] = len(payload)
        new_views.append(nv)
        new_bin.extend(payload)
    gold['bufferViews'] = new_views
    gold['buffers'][0]['byteLength'] = len(new_bin)
    if fmt == 'webp':
        for image in gold['images']:
            if image.get('bufferView') in image_views:
                image['mimeType'] = 'image/webp'
    js = json.dumps(gold, separators=(',', ':')).encode()
    js += b' ' * ((-len(js)) % 4)
    new_bin.extend(b'\0' * ((-len(new_bin)) % 4))
    total = 12 + 8 + len(js) + 8 + len(new_bin)
    suffix = '-hi-webp' if fmt == 'webp' else '-hi'
    out = ASSET_DIR / f'{key}{suffix}.glb'
    out.write_bytes(
        b'glTF' + struct.pack('<II', 2, total)
        + struct.pack('<I', len(js)) + b'JSON' + js
        + struct.pack('<I', len(new_bin)) + b'BIN\0' + bytes(new_bin)
    )
    print(f'{key}: {current.stat().st_size/1048576:.2f} -> {out.stat().st_size/1048576:.2f} MB ({fmt})')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source-dir', required=True, type=Path)
    parser.add_argument('--format', choices=('jpeg', 'webp'), default='jpeg')
    parser.add_argument('--only', choices=sorted(SOURCES))
    args = parser.parse_args()
    keys = [args.only] if args.only else sorted(SOURCES)
    for key in keys:
        build_one(key, args.source_dir, args.format)


if __name__ == '__main__':
    main()
