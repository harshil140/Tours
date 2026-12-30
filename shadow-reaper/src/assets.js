// The painted art (prepared by tools/prepare-art.py), inlined into the build.
import floor from './art/floor.webp';
import wallPlain from './art/wall-plain.webp';
import wallCarved from './art/wall-carved.webp';
import sarcophagus from './art/sarcophagus.webp';
import statue from './art/statue.webp';
import column from './art/column.webp';
import title from './art/title.webp';
import archer from './art/archer.webp';
import archerRim from './art/archer-rim.webp';
import hound from './art/hound.webp';
import houndRim from './art/hound-rim.webp';
import pavise from './art/pavise.webp';
import paviseRim from './art/pavise-rim.webp';
import golem from './art/golem.webp';
import golemRim from './art/golem-rim.webp';
import necromancer from './art/necromancer.webp';
import necromancerRim from './art/necromancer-rim.webp';
import colossus from './art/colossus.webp';
import colossusRim from './art/colossus-rim.webp';
import marshal from './art/marshal.webp';
import marshalRim from './art/marshal-rim.webp';
import ground from './art/ground.webp';
import reaper from './art/reaper.webp';
import reaperRim from './art/reaper-rim.webp';
import relics from './art/relics.webp';
import icons from './art/icons.webp';
import hero from './art/hero.webp';
import king from './art/king.webp';
import weapons from './art/weapons.webp';

export const ART = {};
export const TITLE_URL = title;
export const RELICS_URL = relics;
export const ICONS_URL = icons;

// `onload` rather than img.decode(): decode can stay pending forever in some
// embedded mobile views, which left the game stuck on its loading screen.
function picture(name, url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => reject(new Error(`the picture "${name}" never finished loading`)), 30000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error(`the picture "${name}" could not be read`));
    };
    img.src = url;
  });
}

export async function loadArt(progress) {
  const files = { reaper, reaperRim, ground, relics, archer, archerRim, hound, houndRim, pavise, paviseRim, golem, golemRim, necromancer, necromancerRim, colossus, colossusRim, marshal, marshalRim, king, weapons, hero, floor, wallPlain, wallCarved, sarcophagus, statue, column };
  const names = Object.keys(files);
  let done = 0;
  // one at a time: easier on a phone's memory, and the bar moves steadily
  for (const name of names) {
    ART[name] = await picture(name, files[name]);
    progress?.(++done / names.length);
  }
}
