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
import relics from './art/relics.webp';
import hero from './art/hero.webp';
import king from './art/king.webp';
import weapons from './art/weapons.webp';

export const ART = {};
export const TITLE_URL = title;
export const RELICS_URL = relics;

export async function loadArt() {
  const files = { ground, relics, archer, archerRim, hound, houndRim, pavise, paviseRim, golem, golemRim, necromancer, necromancerRim, colossus, colossusRim, marshal, marshalRim, king, weapons, hero, floor, wallPlain, wallCarved, sarcophagus, statue, column };
  await Promise.all(Object.entries(files).map(async ([name, url]) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    ART[name] = img;
  }));
}
