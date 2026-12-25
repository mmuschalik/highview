import { lotBoundary, insideLot } from './siteLayout.js';
import { terrainHeight } from './terrain.js';

export function inPolygon(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, az] = polygon[j], [bx, bz] = polygon[i];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

const area = lotBoundary.reduce((sum, p, i) => {
  const q = lotBoundary[(i + 1) % lotBoundary.length];
  return sum + p[0] * q[1] - q[0] * p[1];
}, 0);
const sign = Math.sign(area);
export function boundaryPoint(edge, t, inset) {
  const a = lotBoundary[edge], b = lotBoundary[(edge + 1) % lotBoundary.length];
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  return [a[0] + t * dx - sign * dz / length * inset,
    a[1] + t * dz + sign * dx / length * inset];
}

// Lawn runs all the way to the fence (no artificial perimeter mulch stripe);
// organic curved corner drifts + front native garden provide natural planting pockets.
export const lawnOutline = lotBoundary;
export const houseBed = [
  [-0.65, -14.75], [7.05, -14.75], [7.05, -8.80], [13.20, -8.80],
  [15.6, -8.35], [22.0, -8.35], [22.0, 2.9], [19.6, 3.6], [17.4, 4.6], [14.8, 5.2], [11.6, 4.2],
  // Soft, wavering lawn edge along the rear wall rather than a straight strip
  [11.2, 1.45], [9.8, 1.25], [8.3, 0.95], [6.8, 1.05], [5.3, 1.35],
  [3.9, 1.25], [2.4, 0.95], [0.9, 1.05], [-0.2, 1.15], [-0.65, 0.75],
];
export const gardenPath = [
  [20.6, 1.8], [19.4, 3.6], [17.4, 4.6], [14.8, 5.2],
  [12.4, 5.0], [11.0, 3.4], [11.0, 1.0],
];
// Above-ground spa centre. The former courtyard (originally the firepit nook, centred
// ~[8.2, 5.95]) and its boulders are laid out relative to this point.
export const SPA_X = 6.35, SPA_Z = 4.90;
// Gravel courtyard removed by owner (was the firepit / spa nook) — back to lawn.
export const firepitOutline = [];
// Broad, flowing front garden: curved planted bays replace the triangular lawn.
// Quadratic samples are shared by the texture, planting masks and steel edging.
function roundedOutline(points, steps = 10) {
  const result = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[(i + points.length - 1) % points.length];
    const p = points[i], next = points[(i + 1) % points.length];
    const a = [(prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2];
    const b = [(next[0] + p[0]) / 2, (next[1] + p[1]) / 2];
    for (let j = 0; j < steps; j++) {
      const t = j / steps, u = 1 - t;
      result.push([u*u*a[0] + 2*u*t*p[0] + t*t*b[0], u*u*a[1] + 2*u*t*p[1] + t*t*b[1]]);
    }
  }
  return result;
}
export const frontGarden = roundedOutline([
  [20.7, -7.8], [31.5, -9], [35, -2], [25, 8], [16, 14],
  [12.6, 9.1], [14.2, 6.5], [18.1, 5.4], [20.9, 3.0],
  [22.0, 0.3], [21.6, -3.0],
]);
// Option #3: Slim ~1.25m mulch planting border on the right-hand (fence) side of the driveway
export const drivewayFenceStrip = [
  [13.5, -11.9], [20.0, -11.0], [27.2, -10.5],
  [27.2, -11.9], [20.0, -12.3], [13.5, -13.3],
];
// Dark eucalyptus bark mulch directly under the plants between house skirt & sandstone steps
export const skirtPlantStrip = [
  [19.95, -6.65], [21.15, -6.65], [21.15, 0.55], [19.95, 0.55],
];
// Dark eucalyptus bark mulch under the tiered shrubs along the Living NW wall (east of x=17.10 entry landing)
export const entryWallMulch = [
  [17.15, -6.65], [20.65, -6.65], [20.65, -8.35], [17.15, -8.35],
];
export const cornerDrifts = [
  // Deep curved planting drift in the South corner
  roundedOutline([
    [-12.5, 9.0], [-4.5, 9.5], [-6.5, 5.4], [-9.2, 4.2], [-11.5, 1.5], [-13.5, 3.0],
  ]),
  // Deep curved planting drift in the SW corner behind the garage/shed side
  roundedOutline([
    [-5.0, -23.0], [1.5, -21.5], [-0.8, -17.5], [-3.2, -16.8], [-5.2, -13.5], [-6.5, -16.0],
  ]),
];
// Native bed wrapping the spa pad and trailing towards the fire pit (spaCourt.js)
export const spaBed = roundedOutline([
  [1.15, 2.5], [1.75, 2.4], [2.0, 3.6], [2.1, 5.0], [4.6, 4.95], [5.0, 4.25], [5.9, 4.2], [7.2, 4.6],
  [8.7, 5.1], [8.9, 5.9], [7.4, 6.2], [5.8, 6.6], [4.4, 7.5], [2.6, 7.3], [1.0, 7.4], [0.85, 5.2],
]);
export function nearGardenPath(x, z, radius = 1.25) {
  for (let i = 1; i < gardenPath.length; i++) {
    const [ax, az] = gardenPath[i - 1], [bx, bz] = gardenPath[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < radius) return true;
  }
  return false;
}
export function inPlantingBed(x, z) {
  if (!insideLot(x, z, 0.45) || nearGardenPath(x, z) || inPolygon(x, z, firepitOutline)) return false;
  return inPolygon(x, z, frontGarden) || cornerDrifts.some((d) => inPolygon(x, z, d));
}

// Optional fire seat beside the deck stairs (Garden Ideas), clear of the sewer run. The patio is level at mid-slope: cut into the uphill side,
// filled on the downhill side, with the lawn regraded to meet it.
export const gardenSeat = { x: 8.95, z: 4.3, r: 1.8 };
gardenSeat.y = terrainHeight(gardenSeat.x, gardenSeat.z) + 0.04;
export function seatGround(x, z) {
  const natural = terrainHeight(x, z);
  const d = Math.hypot(x - gardenSeat.x, z - gardenSeat.z) - gardenSeat.r;
  if (d < 0) return gardenSeat.y;
  // Leave the ground under the deck-stair path and over the stormwater pipe as it is.
  const t = Math.min(1, Math.max(0, (d - 0.65) / 0.95, (x - 10.3) / 0.5, (2.6 - z) / 0.45));
  return gardenSeat.y - 0.05 + (natural - gardenSeat.y + 0.05) * t * t * (3 - 2 * t);
}
