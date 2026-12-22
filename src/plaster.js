import * as THREE from 'three';

// Periodic value noise keeps the wash seamless across adjoining pieces of wall.
function noiseGrid(size, random) {
  const values = Float32Array.from({ length: size * size }, () => random() * 2 - 1);
  const mask = size - 1;
  return (u, v) => {
    const x = u * size, y = v * size;
    const i = Math.floor(x), j = Math.floor(y);
    const a = x - i, b = y - j;
    const tx = a * a * (3 - 2 * a), ty = b * b * (3 - 2 * b);
    const l = i & mask, r = (i + 1) & mask;
    const top = (j & mask) * size, bottom = ((j + 1) & mask) * size;
    return (1 - ty) * ((1 - tx) * values[top + l] + tx * values[top + r]) +
      ty * ((1 - tx) * values[bottom + l] + tx * values[bottom + r]);
  };
}

export function mineralFinishes() {
  let seed = 22;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const [wash, warp, strokes, detail] = [8, 16, 32, 128].map(n => noiseGrid(n, random));
  const size = 1024;
  const levels = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const du = 0.035 * warp(u, v), dv = 0.035 * warp(v, -u);
      const broad = wash(u + du, v + dv);
      const stroke = strokes(u + dv * 0.4, v + du * 0.4 + u);
      levels[y * size + x] = broad * 10 + stroke * 5 + detail(u, v) * 3 + (random() - 0.5) * 7;
    }
  }

  function finish(base, strength) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(size, size);
    for (let i = 0; i < levels.length; i++) {
      const tint = levels[i] * strength;
      pixels.data[4*i] = (base >> 16) + tint;
      pixels.data[4*i+1] = ((base >> 8) & 255) + tint;
      pixels.data[4*i+2] = (base & 255) + tint;
      pixels.data[4*i+3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.002, roughness: 0.95 });
  }
  // Warm beige plaster with a muted olive undertone.
  const wall = finish(0xcec3a9, 1);
  return { wall, ceiling: finish(0xeae3d8, 0.4) };
}

// Project once in house coordinates, including the cloned plaster linings.
// Limit projection to the plaster faces of mixed interior/exterior meshes.
export function mapPlaster(house, wall, ceiling) {
  house.updateMatrixWorld(true);
  const point = new THREE.Vector3(), normal = new THREE.Vector3();
  const isPlaster = mat => mat.map === wall.map || mat.map === ceiling.map;
  house.traverse(mesh => {
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (!materials.some(isPlaster)) return;
    const { attributes, groups, index } = mesh.geometry;
    const { position, uv } = attributes;
    const faces = materials.length === 1
      ? [{ start: 0, count: index?.count ?? position.count }]
      : groups.filter(g => isPlaster(materials[g.materialIndex]));
    for (const { start, count } of faces) {
      for (let k = start; k < start + count; k++) {
        const i = index ? index.getX(k) : k;
        point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
        normal.fromBufferAttribute(attributes.normal, i).transformDirection(mesh.matrixWorld);
        const u = Math.abs(normal.x) > 0.7 ? point.z : point.x;
        const v = Math.abs(normal.y) > 0.7 ? point.z : point.y;
        uv.setXY(i, u / 3.6, v / 3.6);
      }
    }
    uv.needsUpdate = true;
  });
}
