/**
 * PD26221-01 Rev04, PDF page 2, traced in the existing house coordinate frame.
 * +X follows the long walls toward Living; +Z points out through the rear deck.
 * Drawing north is 60 degrees from +X. The east boundary is calibrated to its
 * written 26.29 m length; the remaining traced coordinates are approximate.
 * Keeping this frame avoids rotating the house away from its foundations,
 * excavated terrain, stairs, services and walk-through camera positions.
 */
const eastLength = 26.29;
const pixelsPerMetre = Math.hypot(1139 - 1022, 961 - 278) / eastLength;
const origin = [718, 1040]; // SW bedroom corner, x=0 / z=0
const angle = Math.PI / 3;
function fromPlan([px, py]) {
  const dx = px - origin[0], dy = py - origin[1];
  return [
    (Math.cos(angle) * dx - Math.sin(angle) * dy) / pixelsPerMetre,
    (Math.sin(angle) * dx + Math.cos(angle) * dy) / pixelsPerMetre,
  ];
}

export const siteCorners = {
  west: fromPlan([206, 833]),
  crossoverWest: fromPlan([826, 282]),
  crossoverEast: fromPlan([882, 321]),
  eastNorth: fromPlan([1022, 278]),
  eastSouth: fromPlan([1139, 961]),
  south: fromPlan([745, 1360]),
};
export const lotBoundary = Object.values(siteCorners);
export const easternBoundary = [siteCorners.eastNorth, siteCorners.eastSouth];

// Adjoining parcel lines traced on the TasWater certificate map (page 28).
// Register the map to the model using Lot 7's west, south and eastSouth corners.
function fromCertificate(x, y) {
  const { west, south, eastSouth } = siteCorners;
  const dx = x - 138, dy = y - 321;
  const determinant = 173 * 39 - 169 * 300;
  const a = (39 * dx - 300 * dy) / determinant;
  const b = (173 * dy - 169 * dx) / determinant;
  return west.map((v, i) => v + a * (south[i] - v) + b * (eastSouth[i] - v));
}

// Indicative centre lines in the access corridors between the mapped parcels.
// End the street approaches just inside the asphalt of the modelled turning head.
export const neighbourDriveways = {
  east: [
    [35.3, -2.8],
    fromCertificate(425, 135),
    fromCertificate(460, 330),
    fromCertificate(471, 359),
    fromCertificate(490, 380),
    [9.0, 22.0],
  ],
  west: [
    [32.0, -13.2],
    [28.0, -13.0],
    [24.0, -13.9],
    [10.0, -18.7],
    [7.3, -20.2],
    [5.5, -22.4],
    [5.0, -26.0],
  ],
};

// PlanBuild property report, Location Information map (certificate PDF p. 38).
// Its wider extent shows the collinear parcel divisions beyond Lot 7.
// Scale the traced lengths against the same map's 28.77 m west-to-south edge.
const [wx, wz] = siteCorners.west;
const [sx, sz] = siteCorners.south;
// Similarity transform from the north-up PlanBuild detail using Lot 7's corners.
function fromPlanBuild(x, y) {
  const dx = x - 176, dy = y - 241;
  const scale = 74 ** 2 + 73 ** 2;
  const along = (74 * dx + 73 * dy) / scale;
  const across = (74 * dy - 73 * dx) / scale;
  return [
    wx + along * (sx - wx) - across * (sz - wz),
    wz + along * (sz - wz) + across * (sx - wx),
  ];
}
// Trace the complete adjoining parcels from the wider certificate map. Coordinates
// below use the wider crop (138 px left and 50 px above the registration detail).
function parcelPoint([x, y]) {
  return fromPlanBuild(x - 138, y - 50);
}

const westRear = parcelPoint([261, 240]);
const eastRear = parcelPoint([475, 449]);
const eastAccess = fromCertificate(450, 127);
const eastBend = fromCertificate(486, 335);
const eastFar = fromCertificate(688, 458);

export const neighbourFenceRuns = [
  // Western battle-axe lot: the access mouth beside the turning head stays open.
  [siteCorners.west, westRear, ...[[232, 104], [296, 94], [331, 250],
    [386, 201], [367, 88]].map(parcelPoint)],

  // Eastern lot: connect the narrow access strip to its wider rear yard.
  [eastAccess, eastBend, eastFar, parcelPoint([532, 386]), eastRear, siteCorners.south],

  // Three adjoining Mavis Street parcels. Shared side divisions are drawn once.
  // Small gaps on each frontage represent indicative vehicle entrances.
  ...[
    [[261, 240], [144, 358], [161, 375]],
    [[172, 386], [205, 419]],
    [[320, 299], [205, 419], [222, 436]],
    [[233, 447], [254, 467]],
    [[367, 344], [254, 467], [274, 487]],
    [[285, 498], [311, 524], [419, 395]],
  ].map(run => run.map(parcelPoint)),
];

// Direction of the street edge beside the western parcels, away from the bulb.
const streetStart = fromPlanBuild(248, 151);
const streetEnd = fromPlanBuild(229, 38);
export const streetHeading = Math.atan2(streetEnd[1] - streetStart[1], streetEnd[0] - streetStart[0]);

// Shared polygon clearance for planting and other site elements.
export function insideLot(x, z, clearance = 0) {
  let inside = false;
  for (let i = 0, j = lotBoundary.length - 1; i < lotBoundary.length; j = i++) {
    const [ax, az] = lotBoundary[j], [bx, bz] = lotBoundary[i];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - ax - t * dx, z - az - t * dz) < clearance) return false;
  }
  return inside;
}
