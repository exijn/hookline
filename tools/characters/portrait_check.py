"""Check the PPL.3 portraits and make a shuffled sheet for a blind review.

Usage: python tools/characters/portrait_check.py IMAGE_DIR METRICS_JSON SHEET_PNG
"""
import json
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

IDS = ['tom', 'james', 'victor', 'emma', 'grace', 'otto', 'ryan', 'chloe',
       'max', 'tyler', 'sofia', 'henry', 'maya', 'leo', 'lucy']
BG = np.array([34, 48, 74])


def inspect(path, projected):
    rgb = np.asarray(Image.open(path).convert('RGB'), dtype=np.int16)
    if rgb.shape != (375, 300, 3):
        raise ValueError(f'{path}: expected 300x375, got {rgb.shape}')
    diff = np.max(np.abs(rgb - BG), axis=2)
    yy, xx = np.indices(diff.shape)
    silhouette = (diff > 12) & (xx >= 40) & (xx < 260)
    top = int(np.where(silhouette.any(axis=1))[0][0])
    chin = projected['chin'][1]
    skin = (rgb[:, :, 0] > rgb[:, :, 1] + 12) & (rgb[:, :, 1] > rgb[:, :, 2] + 5)
    skin &= (rgb[:, :, 0] > 78) & (xx >= 50) & (xx < 250)
    face = skin & (yy > top + 27) & (yy < chin + 8)
    face_x = float(xx[face].mean()) if face.any() else float('nan')
    face_luma = float(np.median(.2126 * rgb[:, :, 0][face] + .7152 * rgb[:, :, 1][face] + .0722 * rgb[:, :, 2][face])) if face.any() else float('nan')
    bottom_skin = int((skin & (yy >= 345)).sum())
    corners = [rgb[y, x].tolist() for x, y in [(10, 10), (289, 10), (10, 45), (289, 45)]]
    return {'background': corners, 'pixel_hair_top_pct': round(top / 375 * 100, 1),
            'projected_hair_top_pct': round(projected['hair'][1] / 375 * 100, 1),
            'projected_chin_pct': round(chin / 375 * 100, 1),
            'projected_face_center_pct': round(projected['center'][0] / 300 * 100, 1),
            'pixel_face_center_pct': round(face_x / 300 * 100, 1),
            'face_luma': round(face_luma, 1), 'bottom_skin_pixels': bottom_skin,
            'yaw_deg': round(projected['yaw'], 1)}


def main():
    image_dir, metrics_file, sheet_file = map(Path, sys.argv[1:4])
    projected = json.loads(metrics_file.read_text(encoding='utf8'))
    results = {name: inspect(image_dir / f'{name}_p.jpg', projected[name]) for name in IDS}
    for name, values in results.items():
        print(name, json.dumps(values, ensure_ascii=False))
        assert all(pixel == BG.tolist() for pixel in values['background']), f'{name}: background changed'
        assert 15 <= values['pixel_hair_top_pct'] <= 20, f'{name}: hair top'
        assert 52 <= values['projected_chin_pct'] <= 58, f'{name}: chin'
        assert 44 <= values['pixel_face_center_pct'] <= 52, f'{name}: face centre'
        assert 30 <= values['yaw_deg'] <= 35, f'{name}: head angle'
        assert projected[name]['blink'] == 0 and projected[name]['eyesVisible'], f'{name}: eyes closed'
    (sheet_file.parent / 'portrait-check.json').write_text(json.dumps(results, indent=2, ensure_ascii=False) + '\n', encoding='utf8')

    order = IDS[:]
    random.Random(103).shuffle(order)
    sheet = Image.new('RGB', (5 * 300, 3 * 400), tuple(BG))
    draw = ImageDraw.Draw(sheet)
    for i, name in enumerate(order):
        x, y = (i % 5) * 300, (i // 5) * 400
        sheet.paste(Image.open(image_dir / f'{name}_p.jpg').convert('RGB'), (x, y))
        draw.text((x + 8, y + 376), chr(65 + i), fill='white')
    sheet.save(sheet_file)
    (sheet_file.parent / 'blind-order.json').write_text(json.dumps({chr(65 + i): name for i, name in enumerate(order)}, indent=2) + '\n', encoding='utf8')
    print('sheet', sheet_file)


if __name__ == '__main__':
    main()
