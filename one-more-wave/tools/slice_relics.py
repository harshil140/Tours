"""python3 -I tools/slice_relics.py <folder holding relics_1..4.png>
One icon per mutation, in the order of src/mutations.js, then the four supply rewards, into src/painted as r_<id>."""
import os, sys, re
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src'); src = sys.argv[1]
ids = """honed kindling permashard septic conductor shrapnel gilded_mark static_harvest kinship ambush salvage recycling frostbite rampart lens drill
polished jetstream ossuary anvil contagion cold_rot brittle interest isolation golden_ammo overkill chain_reactor wildfire glacial_clock resonance war_chest
pathogen blood_contract necrotic_bloom shatter echo collapse crit_evolution aftershock toxic_flame superconductor portfolio overcharge_reset sunflare philosopher ley_lines critical_mass
doomsday hydra apex midas_touch gold heal temper blueprint""".split()
for s in range(4):
    a = Image.open(os.path.join(src, f'relics_{s + 1}.png')).convert('RGBA')
    for i, n in enumerate(ids[s * 16:s * 16 + 16]):
        c = a.crop((i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512)); c = c.crop(c.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
        k = 220 / max(c.size); c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS).save(os.path.join(R, 'painted', f'r_{n}.webp'), quality=84, method=6, alpha_quality=90)
print(len(ids), 'icons')
