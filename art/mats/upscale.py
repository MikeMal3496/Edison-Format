"""Sharp playmat artwork: 4x AI upscales of the card art printed on the art mats.

The app's art crops are 400 px; a mat half on a laptop is ~2200 px wide, so they blurred. This fetches YGOPRODeck's
624 px crops, upscales them 4x with Real-ESRGAN (x4plus anime 6B, BSD-3), and writes 1600 px WebPs to
public/mats/<id>.webp.

  python3 -I art/mats/upscale.py <model.pth> <download_dir> ids...
"""
import io
import os
import sys
import urllib.request

import numpy as np
import torch
from PIL import Image
from spandrel import ImageModelDescriptor, ModelLoader

model_path, dl_dir, *ids = sys.argv[1:]
out_dir = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'mats')
os.makedirs(out_dir, exist_ok=True)
torch.set_num_threads(os.cpu_count() or 4)
model = ModelLoader().load_from_file(model_path)
assert isinstance(model, ImageModelDescriptor)
model.eval()

for cid in ids:
    out = os.path.join(out_dir, f'{cid}.webp')
    if os.path.exists(out):
        continue
    src = os.path.join(dl_dir, f'{cid}.jpg')
    if not os.path.exists(src):
        req = urllib.request.Request(f'https://images.ygoprodeck.com/images/cards_cropped/{cid}.jpg', headers={'User-Agent': 'edison-format-build'})
        with urllib.request.urlopen(req, timeout=60) as r, open(src, 'wb') as f:
            f.write(r.read())
    img = Image.open(src).convert('RGB')
    x = torch.from_numpy(np.asarray(img).astype(np.float32) / 255.0).permute(2, 0, 1).unsqueeze(0)
    with torch.no_grad():
        y = model(x).clamp(0, 1)
    up = Image.fromarray((y[0].permute(1, 2, 0).numpy() * 255).round().astype(np.uint8))
    up = up.resize((1600, round(1600 * up.height / up.width)), Image.LANCZOS)
    up.save(out, 'WEBP', quality=84, method=6)
    print('wrote', out, os.path.getsize(out) // 1024, 'KB', flush=True)
