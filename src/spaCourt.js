import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { terrainHeight } from './terrain.js';

/**
 * Owner idea, not on the plans: spa outside the master bedroom window (W6, x 1.15..2.96), part sunk
 * into a low timber deck. The rim (y 0.20) stays under the window sill (y 0.65), so the bed keeps its
 * view. East of the "future 60 m2" area on PD26221-01 (whose near edge runs from about x 1.7, z 2.4).
 */
export const spaDeck = { x0: 1.75, x1: 5.55, z0: 2.0, z1: 5.2, y: -0.42 };
const spa = { x: 3.05, z: 3.9, size: 2.1, rim: 0.20 };

export function buildSpaCourt(parent, { timber, dark, stone, led, plant, firepit }) {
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
  const { x0, x1, z0, z1, y: top } = spaDeck;
  const half = spa.size / 2, gap = 0.015;

  // Deck boards, cut around the spa
  const boards = [], n = 22, pitch = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const z = z0 + (i + 0.5) * pitch;
    const cut = Math.abs(z - spa.z) < half + gap + pitch / 2;
    for (const [a, b] of cut ? [[x0, spa.x - half - gap], [spa.x + half + gap, x1]] : [[x0, x1]]) boards.push([a, b, z]);
  }
  for (const [a, b, z] of boards) box(b - a, 0.028, pitch - 0.006, (a + b) / 2, top - 0.014, z, timber);
  // Dark base down into the slope, with a timber fascia on all four sides
  const base = -1.15;
  box(x1 - x0 - 0.10, top - 0.03 - base, z1 - z0 - 0.10, (x0 + x1) / 2, (top - 0.03 + base) / 2, (z0 + z1) / 2, dark);
  for (const z of [z0, z1]) box(x1 - x0 + 0.04, 0.17, 0.022, (x0 + x1) / 2, top - 0.085, z, timber);
  for (const x of [x0, x1]) box(0.022, 0.17, z1 - z0, x, top - 0.085, (z0 + z1) / 2, timber);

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
  // Step up into the spa, with a warm light under the tread
  const stepX = spa.x + half + 0.19;
  box(0.36, 0.036, 1.10, stepX, top + 0.30, spa.z, timber);
  box(0.30, 0.28, 1.02, stepX - 0.02, top + 0.142, spa.z, dark);
  box(0.006, 0.010, 0.98, stepX + 0.134, top + 0.272, spa.z, led);

  // Slatted privacy screen on the neighbour's side
  const sx0 = x0 + 0.03, sx1 = spa.x + half + 0.10, sh = 1.55, sz = z1 - 0.06;
  const count = Math.floor((sx1 - sx0) / 0.066) + 1;
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.042, sh, 0.022), timber, count);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < count; i++) slats.setMatrixAt(i, m4.makeTranslation(sx0 + i * (sx1 - sx0) / (count - 1), top + 0.04 + sh / 2, sz));
  slats.castShadow = slats.receiveShadow = true;
  slats.name = 'Spa_Screen';
  court.add(slats);
  for (const x of [sx0 + 0.03, (sx0 + sx1) / 2, sx1 - 0.03]) box(0.05, sh + 0.02, 0.05, x, top + sh / 2, sz + 0.038, dark);
  for (const y of [0.30, 1.30]) box(sx1 - sx0, 0.045, 0.02, (sx0 + sx1) / 2, top + y, sz + 0.02, dark);

  // Step down to the lawn, then stepping stones to the fire pit paving
  box(0.36, 0.036, 1.50, x1 + 0.18, top - 0.20, 3.6, timber);
  box(0.30, 0.55, 1.42, x1 + 0.15, top - 0.49, 3.6, dark);
  [[6.32, 3.58, 0.30, 0.3], [6.95, 3.74, 0.27, 1.4], [7.55, 3.94, 0.29, 2.3], [8.15, 4.16, 0.27, 0.8],
    [8.75, 4.36, 0.30, 1.9], [9.36, 4.52, 0.28, 0.1]].forEach(([x, z, r, turn]) => {
    const slab = new THREE.CylinderGeometry(r, r * 1.02, 0.06, 7);
    const s = add(slab, stone, x, terrainHeight(x, z) + 0.015, z);
    s.rotation.y = turn;
    s.scale.z = 0.86;
    if (x > 7) firepit.add(s); // hidden with the old fire pit when Garden Ideas paves this spot
  });

  // Planter on the deck corner
  add(new RoundedBoxGeometry(0.36, 0.34, 0.36, 3, 0.02), dark, 5.27, top + 0.17, 4.92);
  plant('silver', [[5.27, 4.92, 0.62, top + 0.31]]);
  // Native planting: tall and soft behind the screen, low in front so the bedroom sees over it
  plant('feathery', [[4.65, 5.62, 1.15], [5.35, 5.72, 1.05], [5.95, 5.15, 0.95], [1.75, 5.72, 1.05], [2.75, 6.05, 1.10], [3.75, 6.05, 1.0]]);
  plant('sage', [[2.25, 5.62, 1.55], [3.25, 5.62, 1.65], [4.15, 5.66, 1.45], [5.00, 6.05, 1.35], [1.55, 4.95, 1.05]]);
  plant('silver', [[1.48, 2.55, 0.80], [1.42, 4.20, 0.90], [2.95, 1.76, 0.62], [4.55, 1.78, 0.70], [6.00, 4.70, 1.0], [5.55, 6.10, 1.0], [2.25, 6.20, 1.0]]);
  plant('purple', [[1.45, 3.40, 0.85], [2.20, 1.78, 0.60], [3.75, 1.74, 0.62], [5.85, 2.45, 0.80], [4.45, 6.25, 1.05], [3.20, 6.32, 1.0]]);
  plant('poa', [[1.95, 1.80, 0.62], [3.35, 1.70, 0.62], [4.15, 1.72, 0.66], [5.15, 1.76, 0.70], [5.95, 2.05, 0.85], [6.20, 5.05, 0.9], [1.40, 5.60, 0.9]]);
}
