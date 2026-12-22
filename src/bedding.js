import * as THREE from 'three';

// Overlapping, slightly bent creases. Every layer samples the same field, so they nest.
function creases(x, z, seed) {
  const bx = x + 0.07 * Math.sin(5.1 * z + seed), bz = z + 0.08 * Math.sin(4.3 * x - seed);
  return 0.011 * Math.sin(7.3 * bx + 3.1 * bz + seed) + 0.009 * Math.sin(5.2 * bz - 8.9 * bx + 2 * seed) +
    0.006 * Math.sin(17 * bx + 12 * bz) * Math.sin(6 * bz + seed) + 0.002 * Math.sin(31 * bz - 19 * bx);
}

/**
 * Cloth laid over a mattress whose head end is at x = 0 and whose top is y = 0.
 * It covers x0..x1 along the bed, and hangs `drop` over both sides (and the foot when `overFoot`).
 */
function drape({ x0, x1, halfW, drop, lift, thick, seed, overFoot = false }) {
  const radius = 0.045 + lift;
  const length = x1 - x0 + (overFoot ? drop : 0), width = 2 * (halfW + drop);
  const nx = Math.max(12, Math.round(length / 0.022)), nz = Math.round(width / 0.022);
  const cloth = new THREE.PlaneGeometry(1, 1, nx, nz);
  const { position, uv } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const x = x0 + u * length, z = (v - 0.5) * width;
    const dx = overFoot ? Math.max(0, x - x1) : 0, dz = Math.max(0, Math.abs(z) - halfW);
    // Roll over the mattress edge on a quarter circle, then hang straight down.
    const over = Math.max(dx, dz), angle = Math.min(over / radius, Math.PI / 2);
    const down = radius * (1 - Math.cos(angle)) + Math.max(0, over - radius * Math.PI / 2);
    const hang = down / drop;
    const out = radius * Math.sin(angle) + hang * hang * (0.010 + 0.011 * Math.sin(19 * (x + z) + seed) + 0.006 * Math.sin(43 * (x - z)));
    const flat = Math.hypot(dx, dz) || 1;
    // Rounded hems where the layer ends across the bed, so it reads as having thickness.
    const edge = Math.min(u * length, overFoot ? 1 : (1 - u) * length) / 0.035;
    const hem = edge >= 1 ? 1 : Math.sqrt(1 - (1 - edge) ** 2);
    position.setXYZ(i,
      Math.min(x, overFoot ? x1 : x) + dx / flat * out,
      lift + thick * hem + creases(x, z, seed) * (1 - Math.min(1, hang * 2)) - down,
      Math.sign(z) * (Math.min(Math.abs(z), halfW) + dz / flat * out));
    uv.setXY(i, x / 0.8, z / 0.8);
  }
  cloth.computeVertexNormals();
  return cloth;
}

// Two bulged faces meeting at a seam, with the corners pulled into soft points.
function pillowGeometry(depth, width, height, seed) {
  const n = 36, positions = [], uvs = [], indices = [];
  for (const side of [1, -1]) {
    const start = positions.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const u = -Math.cos(Math.PI * i / n), v = -Math.cos(Math.PI * j / n);
      const bulge = Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), 0.42);
      const wrinkle = 0.05 * Math.sin(7 * u * v + 5 * u + seed) + 0.03 * Math.sin(13 * v - 6 * u + seed);
      positions.push(
        depth / 2 * u * (1 - 0.07 * (1 - v * v)),
        side * height / 2 * bulge * (1 + wrinkle) - (side > 0 ? 0.012 * Math.exp(-5 * (u * u + v * v)) : 0),
        width / 2 * v * (1 - 0.05 * (1 - u * u)));
      uvs.push(u * depth / 1.6, v * width / 1.6);
      if (i && j) {
        const k = start + i * (n + 1) + j;
        const quad = [k - n - 2, k - n - 1, k, k - n - 2, k, k - 1];
        indices.push(...(side > 0 ? quad : quad.reverse()));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Duvet with a turned-back top, a foot throw and plumped pillows for one mattress. */
export function addBedding(parent, { x, y, z, width, length, dir, linen, sheet, duvet, throwRug }) {
  const bed = new THREE.Group();
  bed.name = 'Bedding';
  bed.position.set(x, y, z);
  bed.rotation.y = dir > 0 ? 0 : Math.PI;
  parent.add(bed);
  const seed = x * 3.7 + z * 5.3;
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    bed.add(mesh);
    return mesh;
  };
  for (const cloth of [sheet, duvet, throwRug]) cloth.side = THREE.DoubleSide;

  const halfW = width / 2 - 0.02, foot = length - 0.02, top = length * 0.27;
  add(drape({ x0: top, x1: foot, halfW, drop: 0.24, lift: 0.012, thick: 0.035, seed, overFoot: true }), duvet);
  add(drape({ x0: top - 0.02, x1: top + 0.25, halfW, drop: 0.22, lift: 0.032, thick: 0.045, seed }), sheet);
  add(drape({ x0: foot - 0.60, x1: foot - 0.16, halfW, drop: 0.20, lift: 0.034, thick: 0.024, seed }), throwRug);

  const count = width >= 1.3 ? 2 : 1;
  const pillowW = Math.min(0.70, width / count - 0.04);
  for (let i = 0; i < count; i++) {
    const pillow = add(pillowGeometry(0.46, pillowW, 0.17, seed + i * 2), linen);
    pillow.position.set(0.235, 0.125, (i - (count - 1) / 2) * width / 2);
    pillow.rotation.set(0, (i ? -1 : 1) * 0.035, -0.30, 'YXZ');
  }
}
