// Skeleton maths shared by the rig and the painters.
export const SQUASH = 0.74;

// two-bone IK in 3D: returns the middle joint, bending toward `pole`
export function ik(a, b, l1, l2, pole) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  let len = Math.hypot(d[0], d[1], d[2]) || 0.001;
  const u = [d[0] / len, d[1] / len, d[2] / len];
  len = Math.min(len, l1 + l2 - 0.01);
  const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const dot = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2];
  const p = [pole[0] - u[0] * dot, pole[1] - u[1] * dot, pole[2] - u[2] * dot];
  const pl = Math.hypot(p[0], p[1], p[2]) || 1;
  return [
    a[0] + u[0] * x + (p[0] / pl) * h,
    a[1] + u[1] * x + (p[1] / pl) * h,
    a[2] + u[2] * x + (p[2] / pl) * h,
  ];
}

