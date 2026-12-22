/**
 * Highview Court and Tennyson Drive, on theLIST road centrelines (© State of Tasmania) in the house
 * coordinate frame. Levels follow theLIST 5 m contours, eased into a drivable grade (y = 0 is RL 87.24).
 */
export const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Resample a polyline every metre: [x, z, distance along].
function resample(points) {
  const out = [];
  let along = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const length = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(length));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n, along + length * k / n]);
    along += length;
  }
  return out;
}
function relax(points, passes) {
  let p = points.map(q => [q[0], q[1]]);
  for (let k = 0; k < passes; k++) {
    p = p.map((q, i) => i === 0 || i === p.length - 1 ? q : [0, 1].map(c => (p[i - 1][c] + 2 * q[c] + p[i + 1][c]) / 4));
  }
  return resample(p);
}
function levels(table) {
  return s => {
    let i = 1;
    while (i < table.length - 1 && s > table[i][0]) i++;
    const [a, ya] = table[i - 1], [b, yb] = table[i];
    return ya + (yb - ya) * Math.max(0, Math.min(1, (s - a) / (b - a)));
  };
}

export const courtBulb = { x: 36.8, z: -8.6, radius: 7.8 };
const JUNCTION = [70, -46], JUNCTION_Y = 6.0;

// The first 14 m leave the turning head dead straight; then bend up to the junction.
const courtRoute = (() => {
  const { x, z } = courtBulb, a = [46.9, -18.35], b = [59.5, -30.5], points = [[x, z]];
  for (let k = 0; k <= 30; k++) {
    const t = k / 30;
    points.push([0, 1].map(c => (1 - t) ** 2 * a[c] + 2 * t * (1 - t) * b[c] + t * t * JUNCTION[c]));
  }
  return resample(points);
})();
const courtLength = courtRoute.at(-1)[2];
const climb = s => { const u = Math.max(0, s - 6); return u < 6 ? u * u / 12 : u - 3; };

const tennysonRoute = relax(resample([[-5, -168], [-2, -138], [2, -123], [7, -112], [25, -85], [45, -64], JUNCTION, [86, -37], [105, -29], [124, -23], [137, -22], [169, -16], [196, -13]]), 40);
const nearest = (route, x, z) => route.reduce((best, p) => { const d = Math.hypot(p[0] - x, p[1] - z); return d < best[0] ? [d, p] : best; }, [Infinity]);
const mid = nearest(tennysonRoute, ...JUNCTION)[1][2];
const tennysonLevel = levels([[mid - 150, 20], [mid - 119, 17.7], [mid - 51, 12.4], [mid - 9, 7.1], [mid, 6.0], [mid + 9, 5.4], [mid + 101, 2.8], [mid + 145, -2.2]]);

export const court = {
  route: courtRoute, half: 3.2, length: courtLength,
  level: s => -0.2 + (JUNCTION_Y + 0.2) * climb(s) / climb(courtLength),
};
export const tennyson = {
  route: tennysonRoute, half: 3.6, length: tennysonRoute.at(-1)[2],
  // Averaged, so grade changes read as vertical curves.
  level: s => [-9, -6, -3, 0, 3, 6, 9].reduce((sum, k) => sum + tennysonLevel(s + k), 0) / 7,
};

/** Point `s` metres along a street and `t` metres to its side (extends straight past either end). */
export function streetPoint({ route }, s, t = 0) {
  let i = 1;
  while (i < route.length - 1 && route[i][2] < s) i++;
  const [ax, az, a] = route[i - 1], [bx, bz, b] = route[i];
  const ux = (bx - ax) / (b - a), uz = (bz - az) / (b - a);
  // Turn gradually between segments so kerbs do not kink.
  const p = route[Math.max(0, i - 2)], q = route[Math.min(route.length - 1, i + 1)];
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / length, nz = (q[0] - p[0]) / length;
  return [ax + ux * (s - a) + nx * t, az + uz * (s - a) + nz * t];
}
export const distanceTo = (street, x, z) => nearest(street.route, x, z)[0];

// Distance to a street, and the exact distance along it (not just the nearest sample).
function locate({ route }, x, z) {
  let best = Infinity, i = 0;
  for (let k = 0; k < route.length; k++) {
    const d = (route[k][0] - x) ** 2 + (route[k][1] - z) ** 2;
    if (d < best) { best = d; i = k; }
  }
  const p = route[Math.max(0, i - 1)], q = route[Math.min(route.length - 1, i + 1)], length = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const s = route[i][2] + ((x - route[i][0]) * (q[0] - p[0]) + (z - route[i][1]) * (q[1] - p[1])) / length;
  return [Math.sqrt(best), Math.max(0, Math.min(route.at(-1)[2], s))];
}

/** Cut and fill the natural level `h` to carry the streets; `verge` is the level strip beside each kerb. */
export function gradeStreets(x, z, h, verge = 4) {
  if (x < 31 && z > -40) return h;
  if (z > 20 || z < -200 || x < -45 || x > 235) return h;
  let most = 0, sum = 0, weights = 0;
  for (const street of [court, tennyson]) {
    const [d, s] = locate(street, x, z), edge = street.half + verge;
    if (d > edge + 22) continue;
    let w = 1 - smooth(edge, edge + 22, d);
    // The turning head and the lots beside it keep their existing grading.
    if (street === court) w *= smooth(6, 12, s) * smooth(31, 41, x);
    if (street === tennyson) w *= smooth(0, 15, s) * smooth(0, 15, street.length - s);
    const k = w * w * w;
    most = Math.max(most, w); sum += k * street.level(s); weights += k;
  }
  return weights ? h + (sum / weights - h) * most : h;
}
