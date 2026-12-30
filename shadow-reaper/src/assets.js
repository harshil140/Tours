// The painted art (prepared by tools/prepare-art.py), inlined into the build.
import floor from './art/floor.webp';
import wallPlain from './art/wall-plain.webp';
import wallCarved from './art/wall-carved.webp';
import sarcophagus from './art/sarcophagus.webp';
import statue from './art/statue.webp';
import column from './art/column.webp';
import title from './art/title.webp';
import hero from './art/hero.webp';
import guard from './art/guard.webp';

export const ART = {};
export const TITLE_URL = title;

export async function loadArt() {
  const files = { hero, guard, floor, wallPlain, wallCarved, sarcophagus, statue, column };
  await Promise.all(Object.entries(files).map(async ([name, url]) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    ART[name] = img;
  }));
}
