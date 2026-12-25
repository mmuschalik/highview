import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { terrainHeight } from './terrain.js';

/**
 * Owner idea, not on the plans: free-standing spa outside the master bedroom window (W6, x 1.15..2.96)
 * on a plain concrete pad. The rim (y 0.37) stays under the window sill (y 0.65), so the bed keeps its
 * view. East of the "future 60 m2" area on PD26221-01 (whose near edge runs from about x 1.7, z 2.4).
 */
export const spaPad = { x0: 1.80, x1: 4.75, z0: 2.65, z1: 5.15, y: -0.51 };
const spa = { x: 3.05, z: 3.9, size: 2.1, rim: 0.37 };

export function buildSpaCourt(parent, { timber, dark, concrete, rock, plant, boulder, tree, firepit }) {
  const court = new THREE.Group();
  court.name = 'Spa_Court';
  parent.add(court);
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    court.add(m);
    return m;
  };
  const box = (w, h, d, x, y, z, mat) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const { x0, x1, z0, z1, y: top } = spaPad;
  const half = spa.size / 2;

  // Level pad: flush with the lawn on the uphill side, standing out of the slope on the downhill side
  const base = -1.0;
  add(new RoundedBoxGeometry(x1 - x0, top - base, z1 - z0, 2, 0.012), concrete, (x0 + x1) / 2, (top + base) / 2, (z0 + z1) / 2);

  // Spa: dark cabinet, pale moulded rim, water
  const shell = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.28 });
  const cabinet = new THREE.MeshStandardMaterial({ color: 0x34312e, roughness: 0.7 });
  const pillow = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.75 });
  const water = new THREE.MeshPhysicalMaterial({
    color: 0x2f9db4, roughness: 0.06, transparent: true, opacity: 0.72, clearcoat: 1, clearcoatRoughness: 0.05,
  });
  const cabinetTop = spa.rim - 0.10; // below the water, inside the rim
  add(new RoundedBoxGeometry(spa.size - 0.06, cabinetTop - top + 0.02, spa.size - 0.06, 4, 0.05), cabinet,
    spa.x, (cabinetTop + top) / 2, spa.z);
  const roundedSquare = (s, r, path) => {
    path.moveTo(-s + r, -s);
    path.lineTo(s - r, -s); path.quadraticCurveTo(s, -s, s, -s + r);
    path.lineTo(s, s - r); path.quadraticCurveTo(s, s, s - r, s);
    path.lineTo(-s + r, s); path.quadraticCurveTo(-s, s, -s, s - r);
    path.lineTo(-s, -s + r); path.quadraticCurveTo(-s, -s, -s + r, -s);
    return path;
  };
  const rim = roundedSquare(half - 0.02, 0.16, new THREE.Shape());
  rim.holes.push(roundedSquare(half - 0.21, 0.26, new THREE.Path()));
  add(new THREE.ExtrudeGeometry(rim, {
    depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 4, curveSegments: 16,
  }).rotateX(-Math.PI / 2), shell, spa.x, spa.rim - 0.14, spa.z).name = 'Spa_Rim';
  const surface = add(new THREE.ShapeGeometry(roundedSquare(half - 0.20, 0.26, new THREE.Shape()), 16).rotateX(-Math.PI / 2),
    water, spa.x, spa.rim - 0.055, spa.z);
  surface.name = 'Spa_Water';
  surface.castShadow = false;
  // Pale bowl showing through the water
  add(new THREE.ShapeGeometry(roundedSquare(half - 0.20, 0.26, new THREE.Shape()), 16).rotateX(-Math.PI / 2),
    shell, spa.x, spa.rim - 0.09, spa.z);
  for (const [dx, dz] of [[-0.45, -1], [0.45, -1], [-0.45, 1], [0.45, 1]]) { // headrests
    add(new RoundedBoxGeometry(0.30, 0.055, 0.10, 3, 0.024), pillow, spa.x + dx, spa.rim + 0.012, spa.z + dz * (half - 0.21));
  }
  // Step up into the spa
  const stepX = spa.x + half + 0.19;
  box(0.36, 0.036, 1.10, stepX, top + 0.30, spa.z, timber);
  box(0.30, 0.28, 1.02, stepX - 0.02, top + 0.142, spa.z, dark);

  // Flat natural stones across the lawn to the fire pit paving
  let seed = 517;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  [[5.14, 3.74, 0.31], [5.78, 3.60, 0.27], [6.36, 3.68, 0.33], [7.00, 3.70, 0.26], [7.56, 3.98, 0.31], [8.18, 4.12, 0.28],
    [8.78, 4.40, 0.33], [9.40, 4.50, 0.27]].forEach(([x, z, r]) => {
    const sides = 8, points = Array.from({ length: sides }, (_, k) => {
      const a = (k + (rnd() - 0.5) * 0.55) / sides * Math.PI * 2, d = r * (0.84 + rnd() * 0.32);
      return new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d * 0.84);
    });
    const slab = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
      depth: 0.05, bevelEnabled: true, bevelSize: 0.016, bevelThickness: 0.014, bevelSegments: 2,
    }).rotateX(-Math.PI / 2);
    const s = add(slab, rock, x, terrainHeight(x, z) - 0.025, z);
    if (x > 7) firepit.add(s); // hidden with the old fire pit when Garden Ideas paves this spot
  });

  // Dolerite: a few big stones settle the pad into the slope, smaller ones trail towards the fire pit
  const rocks = [
    [4.95, 5.12, 0.62, 0.50, 0.50, 611], [4.30, 5.52, 0.46, 0.38, 0.40, 612], [5.42, 4.72, 0.36, 0.27, 0.32, 613],
    [1.50, 4.92, 0.50, 0.40, 0.44, 614], [1.42, 3.10, 0.36, 0.26, 0.32, 615], [2.62, 5.72, 0.42, 0.32, 0.36, 616],
    [6.70, 5.10, 0.44, 0.30, 0.36, 617], [7.12, 4.86, 0.26, 0.18, 0.22, 618],
    [6.05, 3.02, 0.34, 0.22, 0.28, 619], [6.42, 2.92, 0.20, 0.14, 0.17, 620],
  ];
  for (const b of rocks) boulder(...b);

  // Weathered log lying in the grass
  const log = new THREE.CylinderGeometry(0.115, 0.145, 1.55, 14, 6);
  const p = log.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const wobble = 1 + 0.07 * Math.sin(p.getY(i) * 5.1 + Math.atan2(p.getZ(i), p.getX(i)) * 3);
    p.setX(i, p.getX(i) * wobble + 0.035 * Math.sin(p.getY(i) * 2.4));
    p.setZ(i, p.getZ(i) * wobble);
  }
  log.rotateZ(Math.PI / 2);
  log.computeVertexNormals();
  const lx = 5.95, lz = 5.55;
  const driftwood = add(log, new THREE.MeshStandardMaterial({ color: 0x8f877b, roughness: 0.95 }), lx, terrainHeight(lx, lz) + 0.09, lz);
  driftwood.rotation.y = 0.42;
  driftwood.name = 'Weathered_Log';

  // Loose drifts, each mostly one species, thinning out at the edges
  const drifts = { poa: [], lomandra: [], bronze: [], silver: [], sage: [], purple: [] };
  const taken = rocks.map(([x, z, sx, , sz]) => [x, z, sx + sz + 0.06]); // nothing grows through a rock or the log
  for (const d of [-0.6, -0.3, 0, 0.3, 0.6]) taken.push([lx + d * Math.cos(0.42), lz - d * Math.sin(0.42), 0.34]);
  const drift = (kind, cx, cz, count, rx, rz, size, room) => {
    for (let n = 0, tries = 0; n < count && tries < 300; tries++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
      const x = cx + Math.cos(a) * d * rx, z = cz + Math.sin(a) * d * rz;
      if (x > x0 - 0.22 && x < x1 + 0.22 && z > z0 - 0.22 && z < z1 + 0.22) continue;
      if (taken.some(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) < (room + tr) / 2)) continue;
      taken.push([x, z, room]);
      drifts[kind].push([x, z, size * (0.75 + rnd() * 0.5)]);
      n++;
    }
  };
  // taller at the back for a soft screen from behind, low towards the house and the path
  drift('sage', 2.2, 6.55, 6, 1.1, 0.5, 1.75, 0.55);
  drift('sage', 4.7, 6.45, 4, 0.7, 0.4, 1.5, 0.50);
  drift('lomandra', 3.4, 6.15, 8, 1.1, 0.45, 1.35, 0.36);
  drift('bronze', 1.45, 5.75, 6, 0.4, 0.7, 1.2, 0.34);
  drift('bronze', 5.6, 6.0, 6, 0.7, 0.35, 1.1, 0.34);
  drift('purple', 3.6, 5.55, 5, 0.9, 0.25, 0.85, 0.36);
  drift('poa', 1.45, 3.9, 9, 0.28, 1.3, 0.95, 0.26);
  drift('poa', 5.6, 5.05, 9, 0.8, 0.45, 1.0, 0.28);
  drift('poa', 7.4, 5.45, 12, 1.1, 0.45, 1.0, 0.28);
  drift('silver', 6.5, 5.65, 5, 0.9, 0.35, 0.9, 0.38);
  drift('lomandra', 8.1, 5.55, 4, 0.5, 0.3, 1.0, 0.34);
  // stray tussocks beside the stones and out in the lawn
  drift('poa', 6.2, 3.02, 6, 0.65, 0.22, 0.85, 0.24);
  drift('poa', 8.3, 3.62, 3, 0.45, 0.12, 0.75, 0.24);
  for (const [kind, list] of Object.entries(drifts)) {
    plant(kind, list.filter(([x]) => x <= 7));
    plant(kind, list.filter(([x]) => x > 7), firepit);
  }

  // Two small multi-stemmed gums behind, to break up the view of the houses
  tree(1.35, 6.75, 2.7, 1.0, 731);
  tree(4.05, 7.0, 2.4, 0.95, 733, firepit); // makes way for the maple in Garden Ideas
}
