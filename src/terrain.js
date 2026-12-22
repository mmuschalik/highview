import { siteCorners } from './siteLayout.js';
import { gradeStreets } from './streets.js';

/** NE clothesline gravel pad footprint and its level bench height (shared with siteAndGarden.js). */
export const clothesPad = { x0: 21.85, x1: 24.60, z0: -2.80, z1: -0.90, y: -0.95 };

/**
 * Shared site terrain elevation model for 6 Highview Court, Riverside (PD26221 Rev03).
 *
 * Coordinate convention:
 *   y = 0.0   => Lower Floor Plan FFL (RL 87.240)
 *   y = +0.56 => Garage FFL (RL 87.800)
 *   x in [0, 20]      => SW gable wall (0) to NE raked front wall (20)
 *   z in [-14.13, 0]  => NW garage/driveway side (-Z) to SE deck/backyard (+Z)
 *
 * Site slopes gently from NW (RL ~87.9 / y=+0.65) down toward SE/South (RL ~85.4 / y=-1.8).
 */
export function terrainHeight(x, z, streets = true) {
  // Survey-calibrated hillside slope matching PD26221-01 (0.2m contours: RL 88.00 NW -> 84.80 SE)
  // and PD26221-07 SE Elevation (exact 1507mm drop from FFL 87.240 at outer-east deck corner x=19.86, z=2.16)
  let h = -0.20 - 0.056 * x - 0.090 * z;

  // Subtle natural Tasmanian hillside undulation outside the immediate building pad
  const distFromHouse = Math.max(
    0,
    Math.hypot(Math.max(0, Math.abs(x - 10) - 12), Math.max(0, Math.abs(z + 5) - 9))
  );
  if (distFromHouse > 0) {
    const undul =
      Math.sin(x * 0.065 + 0.7) * Math.cos(z * 0.055 - 0.4) * 0.55 +
      Math.sin(x * 0.14 - z * 0.11) * 0.20;
    h += undul * Math.min(1, distFromHouse / 14);
  }

  // Smoothly grade the driveway corridor (x in [5.0, 32.0], z in [-16.5, -3.2])
  // with a two-stage grade break (matching PD26221-01):
  //   - Upper apron (x = 6.5 -> 14.5): steeper ~6% slope from Garage FFL (+0.44 -> surface +0.56)
  //     down to entry level (-0.04 -> surface +0.08), minimizing the step down into the front porch!
  //   - Lower driveway (x = 14.5 -> 29.0): gentle ~0.5% grade out to Highview Court crossover (-0.10 -> surface +0.02).
  if (x >= 5.0 && x <= 32.0 && z >= -16.5 && z <= -3.2) {
    const prof = drivewayProfile(Math.min(Math.max(x, 6.5), 29.0));
    const dEdge = Math.max(0, Math.abs(z - prof.centerZ) - prof.halfW);
    const featherZ = z > prof.leftZ ? 4.2 : 2.6;
    const rawZ = Math.max(0, 1 - dEdge / featherZ);
    const rawX = x < 6.5 ? Math.max(0, (x - 5.0) / 1.5) : x > 29.0 ? Math.max(0, (32.0 - x) / 3.0) : 1.0;
    const b = rawZ * rawX;
    const smoothB = b * b * (3 - 2 * b);

    // Smooth vertical curve across the grade break at x = 14.5
    const xClamped = Math.max(6.5, Math.min(29.0, x));
    const upperLine = 0.44 - ((xClamped - 6.5) / 8.0) * 0.48; // +0.44 at x=6.5 -> -0.04 at x=14.5
    const lowerLine = -0.04 - ((xClamped - 14.5) / 14.5) * 0.06; // -0.04 at x=14.5 -> -0.10 at x=29.0
    const k = Math.max(0, Math.min(1, (xClamped - 12.5) / 4.0));
    const kSmooth = k * k * (3 - 2 * k);
    const driveTarget = upperLine * (1 - kSmooth) + lowerLine * kSmooth;

    h = h * (1 - smoothB * 0.90) + driveTarget * (smoothB * 0.90);
  }

  // Gently grade the Highview Court cul-de-sac bowl (matching RL 87.60 NW -> 87.20 E contours)
  // so the road surface stays realistically level/crowned rather than plunging with the eastern gully
  if (x >= 25.0 && x <= 52.0 && z >= -44.0 && z <= 3.0) {
    const bx = Math.max(0, Math.min(1, (x - 25.0) / 5.5));
    const bz = z <= -2.0 ? 1.0 : Math.max(0, 1 - (z + 2.0) / 5.0);
    const out = Math.max(0, Math.min(1, (52.0 - x) / 8.0));
    const roadBlend = bx * bz * out * 0.85;
    // Gentle crossfall across cul-de-sac from +0.25 (NW / RL 87.49) down to -0.15 (E / RL 87.09)
    const roadTarget = -0.10 - 0.025 * (z + 9.0) - 0.012 * (x - 30.0);
    h = h * (1 - roadBlend) + roadTarget * roadBlend;
  }
  if (streets) h = gradeStreets(x, z, h);

  // Gently berm the planted earth against the outer side of the NE front Corten/gravel steps
  // (strictly OUTSIDE the east masonry wall x >= 20.05 so zero soil breaches into the eastern subfloor!)
  if (x >= 20.05 && x <= 25.4 && z >= -7.4 && z <= 1.8) {
    const tStep = Math.max(0, Math.min(1, (z - -6.75) / 8.05));
    const stepLineY = 0.05 * (1 - tStep) + -1.44 * tStep;
    const targetY = stepLineY - 0.06;
    // Full berm right along the steps (x = 20.5..22.0), tapering smoothly out to x = 25.4
    const bx =
      x < 20.5
        ? Math.max(0, (x - 20.05) / 0.45)
        : x > 22.0
        ? Math.max(0, (25.4 - x) / 3.4)
        : 1.0;
    const bz =
      z < -6.6
        ? Math.max(0, (z - -7.4) / 0.8)
        : z > 0.6
        ? Math.max(0, (1.8 - z) / 1.2)
        : 1.0;
    const b = bx * bz;
    const smoothB = b * b * (3 - 2 * b);
    if (targetY > h) {
      h = h * (1 - smoothB) + targetY * smoothB;
    }
  }

  // Keep terrain excavated cleanly below the recessed entry concrete porch slab (x in [13.1, 15.5], z in [-7.4, -5.6])
  if (x >= 12.8 && x <= 15.8 && z >= -7.55 && z <= -5.5) {
    const bx = x < 13.2 ? (x - 12.8) / 0.4 : x > 15.4 ? (15.8 - x) / 0.4 : 1.0;
    const bz = z < -7.25 ? (z - -7.55) / 0.3 : z > -5.8 ? (-5.5 - z) / 0.3 : 1.0;
    const b = Math.max(0, Math.min(1, bx * bz));
    const sb = b * b * (3 - 2 * b);
    h = h * (1 - sb) + -0.14 * sb;
  }

  // Cut & bench the garage slab pad (x in [0.0, 6.48], z in [-14.13, -8.04]) PLUS a ~1.8m flat/gently-graded
  // side walkway outside Garage Door 13 (x = -1.8..0.0) & NW batter toe (z = -15.5..-14.13), then smoothly
  // batter up to natural hillside toward the SW/NW boundaries (per PD26221-01 TOP/TOE OF BATTER & PD26221-09 SW Elevation)!
  if (x >= -4.2 && x <= 7.2 && z >= -17.6 && z <= -7.95) {
    const bx =
      x < -1.8
        ? Math.max(0, (x - -4.2) / 2.4)
        : x > 6.48
        ? Math.max(0, (7.2 - x) / 0.72)
        : 1.0;
    const bz =
      z < -15.4
        ? Math.max(0, (z - -17.6) / 2.2)
        : z > -8.20
        ? Math.max(0, (-7.95 - z) / 0.25)
        : 1.0;
    const b = Math.max(0, Math.min(1, bx * bz));
    const sb = b * b * (3 - 2 * b);
    const garagePadY = 0.42;
    if (garagePadY < h) {
      h = h * (1 - sb) + garagePadY * sb;
    }
  }

  // Level the widened western bin bay and access aisle beside the garage.
  // Feather the cut beyond the pad so the uphill bank cannot bury the bins/path.
  {
    const dx = Math.max(2.04 - x, 0, x - 4.44);
    const dz = Math.max(-16.98 - z, 0, z + 14.00);
    const b = Math.max(0, 1 - Math.max(dx, dz) / 0.60);
    const blend = b * b * (3 - 2 * b);
    if (h > 0.40) h += (0.40 - h) * blend;
  }

  // Smooth threshold grade right outside the under-deck subfloor access opening (x in [14.1, 15.7], z in [-0.15, 0.9])
  if (x >= 13.8 && x <= 16.0 && z >= -0.2 && z <= 1.2) {
    const bx = x < 14.2 ? (x - 13.8) / 0.4 : x > 15.6 ? (16.0 - x) / 0.4 : 1.0;
    const bz = z > 0.4 ? (1.2 - z) / 0.8 : 1.0;
    const b = Math.max(0, Math.min(1, bx * bz));
    const sb = b * b * (3 - 2 * b);
    const accessY = subfloorGroundY(x, -0.11);
    if (accessY < h) {
      h = h * (1 - sb) + accessY * sb;
    }
  }

  // Item 16: shallow cut for the level 1.2m Stair B landing (top y=-0.960).
  // Preserve the existing stair endpoint grade (-0.985); blend the surrounding bank.
  {
    const dx = Math.max(10.23 - x, 0, x - 11.43);
    const dz = Math.max(1.06 - z, 0, z - 2.26);
    const blend = Math.max(0, 1 - Math.max(dx, dz) / 0.30);
    if (blend > 0 && h > -0.985) h += (-0.985 - h) * blend;
  }

  // Level cut-and-fill bench for the NE clothesline gravel pad. Natural ground falls
  // ~0.65m corner-to-corner here; bench at y=-0.95 (gravel ~0.10m below the adjacent
  // garden-step tread): ~0.2m cut uphill, ~0.45m fill downhill, battered out to the
  // dolerite boulder line. Hard edge on the steps side so the steps are untouched.
  {
    const p = clothesPad;
    if (x > p.x0 - 0.05 && x < p.x1 + 0.9 && z > p.z0 - 0.6 && z < p.z1 + 0.9) {
      const dx = x < p.x0 ? (p.x0 - x) / 0.05 : x > p.x1 ? (x - p.x1) / 0.9 : 0;
      const dz = z < p.z0 ? (p.z0 - z) / 0.6 : z > p.z1 ? (z - p.z1) / 0.9 : 0;
      const b = Math.max(0, 1 - Math.max(dx, dz));
      const sb = b * b * (3 - 2 * b);
      h += (p.y - h) * sb;
    }
  }

  // Cut-and-fill building pad & driveway apron for 8 Highview Court (Lot 7, eastern neighbour)
  // Registered to (-2.72, 20.53) at -1.827 rad: local +X = into Lot 7, local +Z = along 21.72m boundary toward south.
  {
    const dx = x - -2.72, dz = z - 20.53;
    const c = Math.cos(-1.827), s = Math.sin(-1.827);
    // Inverse rotation (world -> local)
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    const ex = Math.max(-9.8 - lx, 0, lx - 10.6);
    const ez = Math.max(-12.2 - lz, 0, lz - 9.4);
    const feather = lx < -9.8 ? 1.4 : 2.6;
    const b = Math.max(0, 1 - Math.max(ex, ez) / feather);
    if (b > 0) {
      const sb = b * b * (3 - 2 * b);
      const padY = -1.85;
      h = h * (1 - sb) + padY * sb;
    }
  }
  return h;
}

/**
 * Excavated subfloor ground elevation (E.S.L.) under the suspended timber floor.
 * Gently graded to drain toward the SE/NE corner (per R26397-17 Note 2.2d) while
 * keeping site cut <= 1.5m (per R26397-01 Note F6) and providing realistic clearance
 * beneath the 2/190x45 LVL14 floor bearers (y = -0.40).
 */
export function subfloorGroundY(x, z) {
  return -1.12 - 0.024 * x - 0.022 * z;
}

/**
 * Smooth 0..1 mask strictly inside the suspended timber subfloor footprint:
 *   - West/Central wing: x in [0.15, 13.20], z in [-7.85, -0.15] (behind RW1/RW2)
 *   - East Living wing:  x in [13.20, 19.85], z in [-6.55, -0.15] (behind RW3)
 * Returns 0 outside the perimeter walls so exterior grade & garden are completely unchanged.
 */
export function subfloorFootprintMask(x, z) {
  if (x <= 0.15 || x >= 19.85 || z >= -0.15) return 0;
  const zMin = x <= 13.20 ? -7.85 : x <= 14.60 ? -5.75 : -6.55;
  if (z <= zMin) return 0;

  const pad = 0.45;
  const bx = Math.min(
    Math.min(1, (x - 0.15) / pad),
    Math.min(1, (19.85 - x) / pad)
  );
  const bz = Math.min(
    Math.min(1, (z - zMin) / pad),
    Math.min(1, (-0.15 - z) / pad)
  );
  const b = Math.max(0, Math.min(1, bx * bz));
  return b * b * (3 - 2 * b);
}

/**
 * Shared driveway cross-section, used by concrete, grading and fence clearance.
 * Keep the garage turning apron; taper to a straight 2.4m road approach
 * through the traced crossover, without flaring toward the adjoining lot.
 */
export function drivewayProfile(x) {
  let leftZ = -8.16;
  let rightZ;
  if (x <= 11.0) {
    rightZ = -13.90;
  } else if (x <= 20.0) {
    // Retain the original garage-apron taper beside the house.
    const t = (x - 11.0) / 9.0;
    const blend = t * t * (3 - 2 * t);
    rightZ = -13.90 * (1 - blend) + -11.10 * blend;
  } else {
    const a = siteCorners.crossoverWest, b = siteCorners.crossoverEast;
    const crossoverX = (a[0] + b[0]) / 2;
    const crossoverZ = (a[1] + b[1]) / 2;
    // Straighten only the road-side bend: one line from the existing neck
    // through the crossover, continuing in the same direction to the road.
    const along = (x - 20.0) / (crossoverX - 20.0);
    const center = -9.63 + (crossoverZ + 9.63) * along;
    const half = 1.47 + (1.20 - 1.47) * Math.min(1, along);
    leftZ = center + half;
    rightZ = center - half;
  }
  const centerZ = (leftZ + rightZ) * 0.5;
  const halfW = (leftZ - rightZ) * 0.5;
  return { centerZ, halfW, leftZ, rightZ };
}

/**
 * Roof elevation for the main 10.0° skillion roof (ridge at z = -8.145, sloping down toward +Z).
 */
export function mainRoofY(z) {
  return 4.65 - (z + 8.145) * Math.tan((10.0 * Math.PI) / 180);
}

/** Shared top line for walls following the main rake, below the roof finish. */
export function mainWallTopY(z) {
  return mainRoofY(z) - 0.06;
}

/**
 * Roof elevation for the 13.0° garage skillion roof (ridge at z = -8.145, sloping down toward -Z).
 */
export function garageRoofY(z) {
  return 4.65 - (-8.145 - z) * Math.tan((13.0 * Math.PI) / 180);
}
