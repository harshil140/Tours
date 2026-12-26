"""Portraits p_<id> from painted portrait_<id>.png (1024 square): python -I tools/slice_faces.py <folder>. Head and shoulders, clear of the generator's mark at the lower right."""
import sys, os
from PIL import Image, ImageFilter
D = sys.argv[1]; OUT = os.environ.get('OMW_OUT', 'src/painted')
BOX = {'merchant': (150, 40), 'sunpriest': (150, 30), 'tempest': (120, 60), 'engineer': (130, 30), 'marshal': (110, 50), 'necromancer': (120, 50), 'alchemist': (110, 50)}
for t, (x, y) in BOX.items():
    p = f'{D}/portrait_{t}.png'
    if os.path.exists(p): i = Image.open(p).convert('RGB'); i.crop((x, y, x + 750, y + 750)).resize((340, 340), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 60, 2)).save(f'{OUT}/p_{t}.webp', quality=90, method=6); print(t)
