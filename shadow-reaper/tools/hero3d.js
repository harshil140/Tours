// The hero as a jointed 3D model with keyed animation, rendered to sprite frames
// by tools/render-hero.mjs. Units are metres; he stands about 1.8 tall, faces +Z.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = THREE.MathUtils.lerp;
const ease = (t) => t * t * (3 - 2 * t);

const ramp = new THREE.DataTexture(new Uint8Array([150, 150, 255, 255]), 4, 1, THREE.RedFormat);
ramp.needsUpdate = true;
// toon shading with a violet rim so he reads against dark floors
function toon(color, rim = 0.55) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: ramp, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
      outgoingLight += vec3(0.55, 0.38, 0.95) * edge * ${rim.toFixed(2)};
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `rim${rim}`;
  return m;
}
const ink = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  vertexShader: `void main(){ vec3 n = normalize(normalMatrix * normal);
    vec4 p = modelViewMatrix * vec4(position,1.0); p.xy += n.xy * 0.026;
    gl_Position = projectionMatrix * p; }`,
  fragmentShader: `void main(){ gl_FragColor = vec4(0.035,0.025,0.06,1.0); }`,
});

const MAT = {
  cloth: toon(0x2b2a31, 0.18), hood: toon(0x24232b, 0.3), armor: toon(0x6d6a82, 0.34), trim: toon(0xc4bdd4, 0.14),
  leather: toon(0x87592f, 0.2), boot: toon(0x4d362b, 0.2), dark: toon(0x1d1c22, 0.12), void: new THREE.MeshBasicMaterial({ color: 0x0b0812 }),
  cape: toon(0x2c2438, 0.35), sash: toon(0x5e3688, 0.2),
  glow: new THREE.MeshBasicMaterial({ color: 0xc9a2ff }), core: new THREE.MeshBasicMaterial({ color: 0xffffff }),
};

function part(parent, geo, mat, x = 0, y = 0, z = 0, outline = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (outline) m.add(new THREE.Mesh(geo, ink));
  parent.add(m);
  return m;
}
// a limb segment hanging from its joint: tapered tube with round ends
function limb(parent, len, r0, r1, mat) {
  const pts = [];
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, -len + Math.sin(a) * r1 * 0.7)); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0 * 0.7)); }
  return part(parent, new THREE.LatheGeometry(pts, 14), mat);
}
const lathe = (profile) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 18);
const ball = (r) => new THREE.SphereGeometry(r, 16, 12);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

const THIGH = 0.45, SHIN = 0.45, UPPER = 0.31, FORE = 0.29, HIP_Y = 0.94;

function dagger(hand) {
  const g = group(hand, 0, -0.04, 0);
  part(g, new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8), MAT.leather);
  part(g, box(0.13, 0.03, 0.05), MAT.trim, 0, -0.085, 0);
  const s = new THREE.Shape();
  s.moveTo(-0.04, 0); s.quadraticCurveTo(-0.085, -0.22, 0.05, -0.46); s.quadraticCurveTo(0.02, -0.24, 0.045, 0); s.closePath();
  const blade = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false });
  part(g, blade, MAT.glow, 0, -0.1, -0.007);
  const c = part(g, new THREE.CylinderGeometry(0.008, 0.002, 0.32, 5), MAT.core, -0.012, -0.27, 0, false);
  c.rotation.z = 0.12;
  return g;
}

// the soldiers: the hero's skeleton in other clothes, holding other weapons
export const OUTFITS = {
  guard: { cloth: 0x5a2c30, armor: 0x8d8478, trim: 0xd0b070, hood: 0x3a2024, eye: 0xffb060, helm: true, weapon: 'sword' },
  knight: { cloth: 0x2e3650, armor: 0x8b93ad, trim: 0xe0c478, hood: 0x6e7690, eye: 0xffd070, helm: true, plume: 0x8a2c34, cape: 0x2a3358, weapon: 'greatsword', bulk: 1.2 },
  shield: { cloth: 0x4a3c28, armor: 0x9a8050, trim: 0xe8c878, hood: 0x6a5836, eye: 0xffb060, helm: true, weapon: 'mace', shield: true, bulk: 1.14 },
  archer: { cloth: 0x1f4a50, armor: 0x3f6a6e, trim: 0x9fd8cc, hood: 0x2a6064, eye: 0x9ffff0, cape: 0x1c4246, weapon: 'bow' },
  mage: { cloth: 0x452a62, armor: 0x5c3c80, trim: 0xd0a0ff, hood: 0x583078, eye: 0xf090ff, cape: 0x3a2056, weapon: 'staff', orb: 0xd070ff, robe: true },
  summoner: { cloth: 0x2c4a2a, armor: 0x8a8a6a, trim: 0xe0d8b0, hood: 0x36602e, eye: 0xa0ff80, cape: 0x24401e, weapon: 'staff', orb: 0x80ff70, robe: true, horns: true },
};

export function buildHero(o = null) {
  const M = o ? { ...MAT, cloth: toon(o.cloth, 0.2), hood: toon(o.hood, 0.3), armor: toon(o.armor, 0.3), trim: toon(o.trim, 0.14), cape: toon(o.cape ?? o.cloth, 0.3), sash: toon(o.trim, 0.14), glow: new THREE.MeshBasicMaterial({ color: o.eye }) } : MAT;
  const root = new THREE.Group();
  const body = group(root);               // turns and tumbles as a whole
  const hips = group(body, 0, HIP_Y, 0);
  part(hips, lathe([[0.001, -0.11], [0.15, -0.08], [0.165, 0.02], [0.145, 0.09]]), M.cloth).scale.z = 0.75;
  part(hips, new THREE.CylinderGeometry(0.152, 0.163, 0.07, 18), M.sash, 0, 0.06, 0).scale.z = 0.78;
  part(hips, box(0.07, 0.06, 0.02), M.trim, 0, 0.06, 0.128);
  // coat tails at the front and sides
  const tails = [[0, 0.13, 0], [-0.15, -0.02, -1.35], [0.15, -0.02, 1.35]].map(([x, z, yaw]) => {
    const t = group(hips, x, 0.02, z); t.rotation.y = yaw;
    const s = new THREE.Shape();
    s.moveTo(-0.08, 0); s.lineTo(0.08, 0); s.lineTo(0.065, -0.26); s.lineTo(0, -0.34); s.lineTo(-0.065, -0.26); s.closePath();
    part(t, new THREE.ExtrudeGeometry(s, { depth: 0.016, bevelEnabled: false }), M.hood);
    return t;
  });

  const spine = group(hips, 0, 0.08, 0);
  part(spine, lathe([[0.13, -0.02], [0.135, 0.12], [0.19, 0.3], [0.2, 0.4], [0.13, 0.49], [0.06, 0.52]]), M.cloth).scale.z = 0.72;
  part(spine, lathe([[0.15, 0.17], [0.205, 0.31], [0.21, 0.41], [0.15, 0.47]]), M.armor).scale.z = 0.74;
  for (const side of [-1, 1]) {           // crossed straps, front and back
    for (const z of [0.158, -0.158]) part(spine, box(0.045, 0.46, 0.018), M.leather, 0, 0.27, z, false).rotation.z = side * 0.62;
  }
  part(spine, ball(0.035), M.trim, 0, 0.29, 0.165);
  for (const x of [-0.13, 0.13]) part(hips, box(0.075, 0.09, 0.055), M.leather, x, 0.0, -0.1);

  const neck = group(spine, 0, 0.52, 0);
  const head = group(neck, 0, 0.13, 0.025);
  head.scale.setScalar(1.5);
  part(head, ball(0.108), M.void, 0, 0.01, 0);
  // the hood: an open shell with a peak and a drape over the shoulders
  const hood = part(head, new THREE.SphereGeometry(0.148, 22, 16, Math.PI / 2 + 1.12, TAU - 2.24, 0, Math.PI * 0.82), M.hood, 0, 0.038, -0.022);
  hood.rotation.x = -0.26;
  hood.scale.set(1, 1.08, 1.14);
  const peak = part(head, new THREE.ConeGeometry(0.1, 0.25, 12), M.hood, 0, 0.165, -0.085);
  peak.rotation.x = -0.85;
  part(neck, lathe([[0.24, -0.09], [0.17, 0.0], [0.1, 0.06]]), M.hood).scale.z = 0.8;
  part(head, new THREE.SphereGeometry(0.11, 16, 8, 0, TAU, Math.PI * 0.55, Math.PI * 0.3), M.dark, 0, 0.012, 0.004, false); // mask
  for (const x of [-0.04, 0.04]) part(head, ball(0.026), M.glow, x, 0.025, 0.1, false).scale.set(1.35, 0.75, 0.6);
  part(head, new THREE.TorusGeometry(0.142, 0.01, 6, 24, Math.PI * 1.25), M.trim, 0, 0.03, 0.045, false).rotation.set(-0.3, 0, -0.39);

  // side -1 is the off hand (shield or bow), +1 the weapon hand
  function equip(hand, side) {
    const g = group(hand, 0, -0.02, 0);
    const rod = (len, r, mat, y) => part(g, new THREE.CylinderGeometry(r, r, len, 8), mat, 0, y, 0);
    const w = o.weapon;
    if (side === -1) {
      if (o.shield) {
        const s = group(g, -0.02, 0.06, 0.09);
        part(s, box(0.44, 0.6, 0.045), M.armor);
        part(s, box(0.47, 0.05, 0.055), M.trim, 0, 0.3, 0); part(s, box(0.47, 0.05, 0.055), M.trim, 0, -0.3, 0);
        part(s, ball(0.085), M.trim, 0, 0, 0.03).scale.z = 0.5;
      }
      if (w === 'bow') {
        const b = part(g, new THREE.TorusGeometry(0.42, 0.026, 8, 24, Math.PI * 0.9), M.leather, 0, 0, -0.34);
        b.rotation.set(0, -Math.PI / 2, -Math.PI * 0.45);
      }
      return g;
    }
    if (w === 'sword' || w === 'greatsword') {
      const big = w === 'greatsword';
      rod(0.16, 0.024, M.leather, 0);
      part(g, box(big ? 0.24 : 0.17, 0.035, 0.05), M.trim, 0, -0.095, 0);
      part(g, box(big ? 0.095 : 0.07, big ? 0.9 : 0.62, 0.02), M.trim, 0, big ? -0.56 : -0.42, 0);
    } else if (w === 'mace') {
      rod(0.5, 0.028, M.leather, -0.18);
      part(g, ball(0.1), M.armor, 0, -0.44, 0);
      for (const [x, z] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) part(g, ball(0.035), M.trim, x, -0.44, z);
    } else if (w === 'staff') {
      rod(1.5, 0.028, M.leather, 0.12);
      part(g, ball(0.09), new THREE.MeshBasicMaterial({ color: o.orb }), 0, 0.95, 0);
      part(g, new THREE.TorusGeometry(0.12, 0.018, 6, 20), M.trim, 0, 0.95, 0, false);
    } else if (w === 'bow') rod(0.5, 0.012, M.trim, -0.1); // the nocked arrow
    return g;
  }

  if (o?.helm) {
    hood.visible = false; peak.visible = false;
    part(head, new THREE.SphereGeometry(0.142, 18, 10, 0, TAU, 0, Math.PI * 0.55), M.armor, 0, 0.035, -0.004);
    part(head, new THREE.TorusGeometry(0.14, 0.016, 6, 24), M.trim, 0, 0.022, -0.004, false).rotation.x = Math.PI / 2;
    part(head, box(0.022, 0.13, 0.03), M.trim, 0, -0.01, 0.132, false);
    if (o.plume) part(head, box(0.04, 0.12, 0.22), toon(o.plume, 0.2), 0, 0.2, -0.03);
  }
  if (o?.horns) for (const x of [-1, 1]) { const h = part(head, new THREE.ConeGeometry(0.035, 0.2, 8), M.trim, x * 0.11, 0.17, 0); h.rotation.z = -x * 0.6; }
  if (o?.robe) part(hips, lathe([[0.3, -0.72], [0.24, -0.4], [0.17, 0.0]]), M.cloth).scale.z = 0.85;

  const arms = [-1, 1].map((side) => {
    const shoulder = group(spine, side * 0.235, 0.43, 0);
    const pad = part(shoulder, new THREE.SphereGeometry(0.115, 16, 10, 0, TAU, 0, Math.PI * 0.55), M.armor, side * 0.015, 0.0, 0);
    pad.rotation.z = -side * 0.35;
    part(shoulder, new THREE.TorusGeometry(0.108, 0.012, 6, 20), M.trim, side * 0.018, -0.012, 0, false).rotation.set(Math.PI / 2, side * 0.35, 0);
    limb(shoulder, UPPER, 0.085, 0.07, M.cloth);
    const elbow = group(shoulder, 0, -UPPER, 0);
    limb(elbow, FORE, 0.07, 0.056, M.cloth);
    part(elbow, new THREE.CylinderGeometry(0.085, 0.066, 0.2, 12), M.armor, 0, -0.16, 0);
    const hand = group(elbow, 0, -FORE, 0);
    part(hand, ball(0.064), M.leather);
    part(elbow, new THREE.TorusGeometry(0.082, 0.012, 6, 18), M.trim, 0, -0.07, 0, false).rotation.x = Math.PI / 2;
    const held = o ? equip(hand, side) : dagger(hand);
    return { side, shoulder, elbow, hand, held };
  });

  const legs = [-1, 1].map((side) => {
    const hip = group(hips, side * 0.11, -0.03, 0);
    limb(hip, THIGH, 0.11, 0.082, M.cloth);
    part(hip, new THREE.CylinderGeometry(0.096, 0.092, 0.035, 12), M.leather, 0, -0.17, 0, false);
    const knee = group(hip, 0, -THIGH, 0);
    limb(knee, SHIN - 0.05, 0.084, 0.066, M.dark);
    part(knee, ball(0.07), M.armor, 0, -0.005, 0.038).scale.set(0.95, 1.2, 0.8);
    part(knee, new THREE.CylinderGeometry(0.098, 0.076, 0.3, 14), M.boot, 0, -0.27, 0);
    part(knee, new THREE.CylinderGeometry(0.108, 0.108, 0.05, 14), M.trim, 0, -0.12, 0);
    const ankle = group(knee, 0, -SHIN, 0);
    part(ankle, new THREE.CapsuleGeometry(0.075, 0.12, 4, 10), M.boot, 0, -0.012, 0.06).rotation.x = Math.PI / 2;
    return { side, hip, knee, ankle };
  });

  // cape: a sheet from the shoulders whose rows trail and ripple
  const COLS = 10, ROWS = 12;
  const capeGeo = new THREE.PlaneGeometry(1, 1, COLS, ROWS);
  const cape = new THREE.Mesh(capeGeo, M.cape);
  cape.add(new THREE.Mesh(capeGeo, ink));
  spine.add(cape);
  if (o && !o.cape) cape.visible = false;
  if (o?.bulk) { spine.scale.set(o.bulk, 1, o.bulk); for (const l of legs) l.hip.scale.set(o.bulk, 1, o.bulk); }
  function drape(trail, flutter, phase, len = 0.82) {
    const p = capeGeo.attributes.position;
    for (let r = 0; r <= ROWS; r++) {
      const v = r / ROWS;
      for (let c = 0; c <= COLS; c++) {
        const u = c / COLS - 0.5;
        const ragged = r === ROWS ? (c % 2 ? 0.075 : -0.02) : 0;
        const wave = Math.sin(phase * 2 + v * 5 + u * 5) * flutter * v;
        p.setXYZ(r * (COLS + 1) + c,
          u * (0.36 + v * 0.26) + wave * 0.35,
          0.47 - v * len * (1 - trail * 0.28) + ragged + trail * v * v * 0.22,
          -0.17 - trail * v * 0.6 - v * 0.05 - (0.25 - u * u) * 0.12 + wave);
      }
    }
    p.needsUpdate = true;
    capeGeo.computeVertexNormals();
  }

  // bend a two-bone leg so the ankle lands on (y, z) measured from the hip joint
  function reach(leg, z, y) {
    const d = Math.min(THIGH + SHIN - 0.001, Math.max(0.2, Math.hypot(z, y)));
    const aim = Math.atan2(z, -y);
    const a = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d));
    const k = Math.PI - Math.acos((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN));
    leg.hip.rotation.x = -(aim + a);
    leg.knee.rotation.x = k;
    leg.ankle.rotation.x = aim + a - k;
  }

  const SOLE = 0.07; // ankle height with the boot flat on the ground
  function feet(left, right) {
    for (const [leg, f] of [[legs[0], left], [legs[1], right]]) {
      const hipY = hips.position.y - 0.03;
      reach(leg, f.z - hips.position.z, SOLE + (f.y || 0) - hipY);
      leg.ankle.rotation.x += f.pitch || 0;
      leg.hip.rotation.z = leg.side * (f.spread || 0.02);
    }
  }

  // one walking foot: planted and sliding back for part of the cycle, then
  // swinging forward through the air
  function step(ph, stride, lift, duty) {
    const t = ((ph % 1) + 1) % 1;
    if (t < duty) {
      const k = t / duty;
      return { z: stride * (0.5 - k), y: 0, pitch: k < 0.15 ? -0.28 * (1 - k / 0.15) : k > 0.75 ? 0.5 * (k - 0.75) / 0.25 : 0 };
    }
    const k = (t - duty) / (1 - duty);
    return { z: stride * (-0.5 + ease(k)), y: Math.sin(k * Math.PI) * lift + (k < 0.3 ? (0.3 - k) * 0.16 : 0), pitch: lerp(0.75, -0.28, ease(k)) };
  }

  const arm = (i, x, z, elbowX, wrist = 0, y = 0) => {
    const a = arms[i];
    a.shoulder.rotation.set(x, y, a.side * z);
    a.elbow.rotation.x = -elbowX;
    a.hand.rotation.x = wrist;
  };

  function reset() {
    body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
    hips.position.set(0, HIP_Y, 0); hips.rotation.set(0, 0, 0);
    spine.rotation.set(0, 0, 0); neck.rotation.set(0, 0, 0);
    tails.forEach((t) => { t.rotation.x = 0; });
  }

  // every pose takes t in 0..1
  const POSES = {
    idle(t) {
      const b = Math.sin(t * TAU);
      hips.position.y = HIP_Y - 0.035 + b * 0.006;
      spine.rotation.x = 0.08 + b * 0.015; neck.rotation.x = -0.03;
      feet({ z: 0.09, spread: 0.075 }, { z: -0.08, spread: 0.075 });
      arm(0, -0.12 - b * 0.02, 0.24, 0.42, -0.55); arm(1, 0.02 - b * 0.02, 0.24, 0.5, -0.62);
      drape(0.06, 0.012, t * TAU);
    },
    walk(t) {
      const c = Math.cos(t * TAU * 2);
      hips.position.y = HIP_Y - 0.052 - c * 0.028;
      hips.rotation.y = Math.sin(t * TAU) * 0.13;
      spine.rotation.set(0.17, -Math.sin(t * TAU) * 0.22, Math.sin(t * TAU) * 0.035);
      neck.rotation.set(-0.11, Math.sin(t * TAU) * 0.1, 0);
      feet(step(t, 0.78, 0.17, 0.56), step(t + 0.5, 0.78, 0.17, 0.56));
      const s = Math.cos(t * TAU);
      arm(0, s * 0.55 - 0.05, 0.2, 0.55 + Math.max(0, -s) * 0.35, -0.6);
      arm(1, -s * 0.55 - 0.05, 0.2, 0.55 + Math.max(0, s) * 0.35, -0.6);
      tails.forEach((x, i) => { x.rotation.x = -0.12 - Math.abs(Math.sin(t * TAU + i)) * 0.22; });
      drape(0.5, 0.05, t * TAU);
    },
    // long strides with a moment in the air, leaning in, blades trailing
    run(t) {
      const c = Math.cos(t * TAU * 2);
      hips.position.set(0, HIP_Y - 0.07 - c * 0.05, 0.02);
      hips.rotation.y = Math.sin(t * TAU) * 0.18;
      spine.rotation.set(0.45, -Math.sin(t * TAU) * 0.26, Math.sin(t * TAU) * 0.04);
      neck.rotation.set(-0.36, Math.sin(t * TAU) * 0.12, 0);
      feet(step(t, 0.86, 0.34, 0.36), step(t + 0.5, 0.86, 0.34, 0.36));
      const s = Math.cos(t * TAU);
      arm(0, 0.35 + s * 0.75, 0.3, 0.75 - s * 0.25, -0.2);
      arm(1, 0.35 - s * 0.75, 0.3, 0.75 + s * 0.25, -0.2);
      tails.forEach((x, i) => { x.rotation.x = 0.1 - Math.abs(Math.sin(t * TAU + i)) * 0.45; });
      drape(0.95, 0.075, t * TAU);
    },
    creep(t) {
      const c = Math.cos(t * TAU * 2);
      hips.position.set(0, 0.66 - c * 0.02, -0.06);
      hips.rotation.y = Math.sin(t * TAU) * 0.1;
      spine.rotation.set(0.62, -Math.sin(t * TAU) * 0.16, 0); neck.rotation.x = -0.46;
      feet({ ...step(t, 0.66, 0.11, 0.66), spread: 0.09 }, { ...step(t + 0.5, 0.66, 0.11, 0.66), spread: 0.09 });
      const s = Math.cos(t * TAU);
      arm(0, -0.75 + s * 0.2, 0.42, 1.15, -0.5); arm(1, -0.75 - s * 0.2, 0.42, 1.15, -0.5);
      drape(0.42, 0.025, t * TAU, 0.66);
    },
    crouch(t) {
      const b = Math.sin(t * TAU);
      hips.position.set(0, 0.62 + b * 0.008, -0.08);
      spine.rotation.x = 0.55 + b * 0.012; neck.rotation.x = -0.42;
      feet({ z: 0.2, spread: 0.16 }, { z: -0.24, spread: 0.16, pitch: 0.5, y: 0.03 });
      arm(0, -0.7, 0.45, 1.2, -0.5); arm(1, -0.4, 0.5, 1.3, -0.6);
      drape(0.3, 0.008, t * TAU, 0.6);
    },
    // wind up (0-.3), cut (.3-.6), recover; `hand` 0 or 1 swings
    slash(t, hand = 1) {
      const wind = ease(Math.min(1, t / 0.3)), cut = ease(THREE.MathUtils.clamp((t - 0.3) / 0.3, 0, 1)), rest = ease(THREE.MathUtils.clamp((t - 0.65) / 0.35, 0, 1));
      const w = wind * (1 - rest), k = cut * (1 - rest), side = hand ? 1 : -1;
      const lunge = cut * (1 - rest * 0.8);
      hips.position.set(0, HIP_Y - 0.06 - lunge * 0.14, lunge * 0.14);
      hips.rotation.y = side * (-0.35 * w + 0.7 * k);
      spine.rotation.set(0.14 + lunge * 0.24, side * (-0.6 * w + 1.25 * k), 0);
      neck.rotation.y = -side * (-0.45 * w + 0.95 * k) * 0.7;
      feet({ z: hand ? 0.12 + lunge * 0.3 : -0.14, spread: 0.1 }, { z: hand ? -0.14 : 0.12 + lunge * 0.3, spread: 0.1 });
      // the cutting arm goes high and back, then sweeps across and forward
      arm(hand, lerp(lerp(0, -2.5, wind), -0.9, cut) * (1 - rest), lerp(0.25, lerp(1.25, -0.45, cut), wind * (1 - rest)), lerp(0.45, 0.15, cut) + w * (1 - cut) * 0.9, lerp(-0.6, -1.25, k));
      arm(1 - hand, 0.25 * w - 0.3 * k, 0.45, 0.9, -0.7);
      drape(0.3 + lunge * 0.4, 0.04, t * 6);
    },
    // a forward dive roll
    roll(t) {
      const tuck = Math.sin(Math.min(1, t / 0.92) * Math.PI);
      const turn = ease(t) * TAU;
      hips.position.y = HIP_Y - tuck * 0.44;
      spine.rotation.x = 0.2 + tuck * 1.0; neck.rotation.x = tuck * 0.45;
      feet({ z: tuck * 0.2, y: tuck * 0.22, spread: 0.05 }, { z: tuck * 0.02, y: tuck * 0.3, spread: 0.05 });
      arm(0, -0.3 - tuck * 1.3, 0.25, 0.5 + tuck, -0.5); arm(1, -0.3 - tuck * 1.3, 0.25, 0.5 + tuck, -0.5);
      drape(0.55, 0.05, t * 8, 0.82 - tuck * 0.3);
      // tumble about the middle of the curled body
      const cy = lerp(0.9, 0.52, tuck);
      body.rotation.x = turn;
      body.position.set(0, cy - cy * Math.cos(turn) + tuck * 0.04, -cy * Math.sin(turn));
    },
    fall(t) {
      const a = ease(Math.min(1, t / 0.5)), b = ease(THREE.MathUtils.clamp((t - 0.45) / 0.55, 0, 1));
      hips.position.set(0, HIP_Y - a * 0.44 - b * 0.3, -a * 0.05);
      spine.rotation.x = a * 0.5 + b * 0.8; neck.rotation.x = a * 0.4;
      feet({ z: -a * 0.3, spread: 0.12, pitch: a * 0.9 }, { z: a * 0.1 - b * 0.4, spread: 0.12, pitch: b });
      arm(0, -a * 0.5 - b * 0.7, 0.4 + b * 0.4, 0.6); arm(1, -a * 0.3 - b * 0.9, 0.4 + b * 0.4, 0.5);
      drape(0.2 * (1 - b), 0.02, t * 4, 0.82 - a * 0.3);
    },
  };

  // how each weapon is carried and swung, laid over the body poses
  const upright = (a) => { a.hand.rotation.x = -(a.shoulder.rotation.x - -a.elbow.rotation.x); };
  function carry(name, t) {
    const w = o.weapon;
    const walking = name === 'walk' ? Math.sin(t * TAU) * 0.12 : 0;
    if (name === 'fall') return;
    if (w === 'staff') { arm(1, -0.25 + walking, 0.3, 0.9); upright(arms[1]); }
    else if (w === 'bow') { arm(0, -0.3 + walking, 0.28, 0.5); arm(1, -walking, 0.2, 0.35); arms[1].held.visible = false; }
    else if (w === 'greatsword') { arm(1, -0.7 + walking, 0.05, 1.2, -1.2); arm(0, -0.75 + walking, -0.35, 1.25, -0.8); }
    else arm(1, -0.35 + walking, 0.22, 0.8, -0.9);
    if (o.shield) arm(0, -0.55, 0.12, 1.15, -0.55);
  }
  // wind up (0-.4), strike (.4-.65), recover: the pause before the blow is the warning
  function strike(t) {
    const up = ease(Math.min(1, t / 0.4)), hit = ease(THREE.MathUtils.clamp((t - 0.4) / 0.25, 0, 1)), rest = ease(THREE.MathUtils.clamp((t - 0.7) / 0.3, 0, 1));
    const w = o.weapon, on = up * (1 - rest), k = hit * (1 - rest);
    if (w === 'bow') {
      spine.rotation.y = 0.5 * on;
      arm(0, -1.55 * on - 0.3, 0.12, 0.08 + (1 - on) * 0.4);
      arm(1, -1.5 * on, 0.15 + on * 0.25, 0.3 + on * 2.0 * (1 - hit * 0.6), -0.2);
      arms[1].held.visible = t < 0.45;
    } else if (w === 'staff') {
      spine.rotation.x = 0.05 - on * 0.2 + k * 0.45;
      arm(1, lerp(-0.25, -2.5, on) + k * 1.3, 0.3, lerp(0.9, 0.25, on)); upright(arms[1]); arms[1].hand.rotation.x += k * 0.9;
      arm(0, -1.6 * on, 0.3 + on * 0.3, 0.5);
      hips.position.y -= k * 0.08;
    } else if (w === 'greatsword') {
      spine.rotation.x = -on * 0.22 + k * 0.75;
      for (const i of [0, 1]) arm(i, lerp(-0.7, -2.7, on) + k * 2.0, i ? 0.02 : -0.3, lerp(1.2, 0.5, on) * (1 - k * 0.5), lerp(-1.2, -0.3, on) - k * 0.9);
      hips.position.y -= k * 0.14; hips.position.z = k * 0.14;
    } else {
      spine.rotation.set(0.1 + k * 0.25, -0.7 * on + k * 1.4, 0);
      arm(1, lerp(-0.35, -2.5, on) + k * 1.6, lerp(0.22, 0.9, on) - k * 1.2, lerp(0.8, 0.9, on) - k * 0.65, lerp(-0.9, -0.2, on) - k);
      hips.position.z = k * 0.12;
    }
    feet({ z: -0.12 - k * 0.1, spread: 0.12 }, { z: 0.14 + k * 0.22, spread: 0.12 });
    if (o.cape) drape(0.2 + k * 0.4, 0.03, t * 6);
  }

  // strip the small gear: at play size it only reads as noise
  const hands = arms.map((a) => a.hand);
  root.traverse((m) => {
    if (!m.isMesh || m.material === ink) return;
    let inHand = false;
    for (let p = m.parent; p; p = p.parent) if (hands.includes(p)) inHand = true;
    if (!inHand && (m.material === M.leather || (m.material === M.trim && m.geometry.type === 'TorusGeometry'))) m.visible = false;
  });

  return {
    root,
    pose(name, t, ...rest) {
      reset();
      if (name === 'attack') { POSES.idle(0); strike(t); if (o.shield) arm(0, -0.55, 0.12, 1.15, -0.55); return; }
      if (name === 'hit') {
        POSES.idle(0); if (o) carry('idle', 0);
        hips.position.set(0, HIP_Y - 0.12, -0.1); spine.rotation.set(-0.42, 0.25, 0.08); neck.rotation.x = -0.3;
        feet({ z: -0.28, spread: 0.14 }, { z: 0.08, spread: 0.12, y: 0.06 });
        return;
      }
      POSES[name](t, ...rest);
      if (o) carry(name, t);
    },
  };
}

// frames are rendered at 2x and scaled down for clean edges
export const CELL = { w: 210, h: 214, ax: 105, ay: 158, tall: 124 };

export function studio(outfit = null, cell = CELL) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(cell.w * 2, cell.h * 2);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xe4e0f0, 0x2c2420, 1.35));
  const key = new THREE.DirectionalLight(0xfff0dd, 2.4); key.position.set(-2.5, 4, 3); scene.add(key);
  const back = new THREE.DirectionalLight(0x9a7cff, 0.9); back.position.set(3, 2, -3); scene.add(back);
  const hero = buildHero(outfit ? OUTFITS[outfit] : null);
  scene.add(hero.root);
  // pixels per metre: 1.8 m stands `tall` pixels high
  const ppm = cell.tall / 1.72;
  const cam = new THREE.OrthographicCamera(-cell.ax / ppm, (cell.w - cell.ax) / ppm, cell.ay / ppm, -(cell.h - cell.ay) / ppm, 0.1, 40);
  const tilt = 0.56; // looking down about 32 degrees, like the rest of the art
  cam.position.set(0, Math.sin(tilt) * 10, Math.cos(tilt) * 10);
  cam.lookAt(0, 0, 0);
  return {
    canvas: renderer.domElement,
    // facing: screen angle, 0 = right, PI/2 = down toward the camera
    draw(facing, name, t, ...rest) {
      hero.root.rotation.y = Math.PI / 2 - facing;
      hero.pose(name, t, ...rest);
      renderer.render(scene, cam);
    },
  };
}
