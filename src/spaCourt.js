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

export function buildSpaCourt(parent, { timber, dark, concrete, stone, plant, firepit }) {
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

  // Stepping stones to the fire pit paving
  [[5.12, 3.72, 0.28, 1.1], [5.72, 3.62, 0.29, 2.6], [6.32, 3.62, 0.30, 0.3], [6.95, 3.74, 0.27, 1.4], [7.55, 3.94, 0.29, 2.3], [8.15, 4.16, 0.27, 0.8],
    [8.75, 4.36, 0.30, 1.9], [9.36, 4.52, 0.28, 0.1]].forEach(([x, z, r, turn]) => {
    const slab = new THREE.CylinderGeometry(r, r * 1.02, 0.06, 7);
    const s = add(slab, stone, x, terrainHeight(x, z) + 0.015, z);
    s.rotation.y = turn;
    s.scale.z = 0.86;
    if (x > 7) firepit.add(s); // hidden with the old fire pit when Garden Ideas paves this spot
  });

  // One low bed along the far side and round the corner
  plant('silver', [[1.52, 4.55, 0.85], [2.55, 5.50, 0.95], [4.15, 5.52, 0.90]]);
  plant('sage', [[1.62, 5.35, 1.0], [3.35, 5.60, 1.05]]);
  plant('poa', [[1.50, 3.75, 0.8], [2.08, 5.62, 0.9], [2.98, 5.45, 0.8], [3.78, 5.48, 0.85], [4.62, 5.45, 0.85]]);
}
