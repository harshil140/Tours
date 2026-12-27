"""The sound of a foe falling: python tools/make_pop.py  (needs numpy, ffmpeg)
src/sound/source/pop-kenney.mp3 (a CC0 game sound) -> src/sound/pop.ogg: a fifth of its speed higher, as the player chose, and cut after the one
pop, without the faint second click that followed it."""
import os, subprocess, numpy as np
ROOT, R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'), 44100
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, 'src/sound/source/pop-kenney.mp3'), '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
x = x[np.argmax(np.abs(x) > .03 * np.abs(x).max()):]
x = np.interp(np.arange(0, len(x) - 1, 1.3), np.arange(len(x)), x)[:int(.1 * R)]
x[-int(.03 * R):] *= np.linspace(1, 0, int(.03 * R)); x *= .7 / np.abs(x).max()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'libvorbis', '-q:a', '9', os.path.join(ROOT, 'src/sound/pop.ogg')], input=x.astype(np.float32).tobytes(), check=True)
