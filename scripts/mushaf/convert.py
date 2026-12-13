"""Turn the King Fahd Complex vector mushaf (1441-mushaf-hafs-ai.zip) into the app's page images.

Usage (macOS; needs Pillow, numpy and scipy):
    python3 -I scripts/mushaf/convert.py <1441-mushaf-hafs-ai.zip> <repo root> [width]

For each of the 604 pages it renders the vector file with macOS `sips`, trims the empty margin,
puts it on white and writes public/mushaf/NNN.webp. The page itself is not edited.

It also counts the ayah-end rings on every page. Madina mushaf pages end at the end of an ayah,
so the running total of rings gives the last ayah of each page in this print. The run fails unless
the total is exactly 6236. Pages whose last ayah differs from the Tanzil page boundaries the app
uses are listed in scripts/mushaf/check.json (the 1441 print moved some page breaks).
"""

import io
import json
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

RING = np.array([197, 221, 195])  # fill colour of the ayah-end rings (and of the frame)
RENDER_HEIGHT = 2200


def ayah_order(root: Path) -> list[tuple[int, int]]:
    return [
        tuple(map(int, line.split('|')[:2]))
        for line in (root / 'public/quran/quran-uthmani.txt').read_text(encoding='utf-8').splitlines()
        if re.match(r'^\d+\|\d+\|', line)
    ]


def tanzil_counts(root: Path) -> list[int]:
    """Ayahs on each page, from src/lib/pages.ts and the order of the verses in the Tanzil text."""
    starts = [tuple(map(int, m)) for m in re.findall(r'\[(\d+), (\d+)\]', (root / 'src/lib/pages.ts').read_text())]
    order = ayah_order(root)
    index = {key: i for i, key in enumerate(order)}
    edges = [index[s] for s in starts[:604]] + [len(order)]
    return [edges[i + 1] - edges[i] for i in range(604)]


def count_rings(rgba: np.ndarray) -> int:
    h, w = rgba.shape[:2]
    mask = (np.abs(rgba[..., :3].astype(int) - RING).max(axis=2) < 20) & (rgba[..., 3] > 128)
    labels, _ = ndimage.label(mask)
    rings = 0
    for sl in ndimage.find_objects(labels):
        rh, rw = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if 0.02 * h <= rh <= 0.045 * h and 0.015 * w <= rw <= 0.05 * w:
            rings += 1
    return rings


def main() -> None:
    src, root = Path(sys.argv[1]), Path(sys.argv[2])
    width = int(sys.argv[3]) if len(sys.argv) > 3 else 1000
    out = root / 'public/mushaf'
    out.mkdir(parents=True, exist_ok=True)
    expected = tanzil_counts(root)
    results, total = [], 0
    with zipfile.ZipFile(src) as z, tempfile.TemporaryDirectory() as tmp:
        for page in range(1, 605):
            pdf, png = Path(tmp, 'p.pdf'), Path(tmp, 'p.png')
            pdf.write_bytes(z.read(f'1441-mushaf-hafs-ai/{page:03d}___Hafs39__DM.ai'))
            subprocess.run(['sips', '-s', 'format', 'png', '-Z', str(RENDER_HEIGHT), str(pdf), '--out', str(png)],
                           check=True, capture_output=True)
            im = Image.open(png).convert('RGBA')
            rings = count_rings(np.asarray(im))
            box = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
            pad = round(0.015 * im.height)
            im = im.crop((max(box[0] - pad, 0), max(box[1] - pad, 0),
                          min(box[2] + pad, im.width), min(box[3] + pad, im.height)))
            flat = Image.new('RGB', im.size, 'white')
            flat.paste(im, mask=im.getchannel('A'))
            flat = flat.resize((width, round(flat.height * width / flat.width)), Image.LANCZOS)
            buf = io.BytesIO()
            flat.save(buf, 'WEBP', quality=82, method=6)
            (out / f'{page:03d}.webp').write_bytes(buf.getvalue())
            total += buf.tell()
            results.append({'page': page, 'rings': rings, 'tanzil': expected[page - 1],
                            'size': list(flat.size), 'bytes': buf.tell()})
    order = ayah_order(root)
    rings_so_far = tanzil_so_far = 0
    differs = []
    for r in results:
        rings_so_far += r['rings']
        tanzil_so_far += r['tanzil']
        r['last_ayah_print'] = '%d:%d' % order[min(rings_so_far, len(order)) - 1]
        r['last_ayah_tanzil'] = '%d:%d' % order[tanzil_so_far - 1]
        if rings_so_far != tanzil_so_far:
            differs.append(r['page'])
    bad = [] if rings_so_far == 6236 else ['total']
    summary = {'pages': len(results), 'rings': rings_so_far, 'mismatched': bad,
               'page_break_differs_from_tanzil': differs, 'bytes': total, 'width': width}
    (root / 'scripts/mushaf/check.json').write_text(json.dumps({'summary': summary, 'pages': results}, indent=1))
    print(json.dumps(summary))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
