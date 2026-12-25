import * as THREE from 'three';

function linen() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f2ea';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 128; i += 2) {
    ctx.fillStyle = `rgba(120,104,84,${0.04 + rnd() * 0.10})`;
    ctx.fillRect(i, 0, 1, 128);
    ctx.fillStyle = `rgba(120,104,84,${0.03 + rnd() * 0.08})`;
    ctx.fillRect(0, i, 128, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** One S-fold panel hanging from `top` to `bottom`, spanning x0..x1 with a fold about every `pitch`. */
function panel(x0, x1, top, bottom, pitch, seed) {
  const folds = Math.round((x1 - x0) / pitch), nx = folds * 14, ny = 24;
  const cloth = new THREE.PlaneGeometry(1, 1, nx, ny);
  const { position, uv } = cloth.attributes;
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), fall = 1 - uv.getY(i);
    const phase = u * folds * Math.PI * 2;
    // Regular waves at the track, loosening a little towards the hem.
    const loose = fall * (0.35 * Math.sin(u * 9 + seed) + 0.2 * Math.sin(u * 23 - seed));
    const depth = 0.036 + 0.006 * fall * Math.sin(u * 13 + seed);
    position.setXYZ(i,
      x0 + u * (x1 - x0),
      top + (bottom - top) * fall,
      depth * Math.sin(phase + loose));
    uv.setXY(i, u * folds * 1.2, fall * 8);
    // The room is on the -z side: folds towards it catch the light, the valleys behind stay darker.
    shade.fill(0.80 - 0.20 * Math.sin(phase + loose), i * 3, i * 3 + 3);
  }
  cloth.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  cloth.computeVertexNormals();
  return cloth;
}

/** Ceiling-hung S-fold curtains, drawn open: a slim track from x0 to x1, and one panel per [from, to]. */
export function addCeilingCurtain(parent, { name, x0, x1, z, ceiling, floor, panels, warm, trackMaterial }) {
  const group = new THREE.Group();
  group.name = name;
  group.position.z = z;
  const track = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.016, 0.03), trackMaterial);
  track.position.set((x0 + x1) / 2, ceiling - 0.008, 0);
  group.add(track);
  const fabric = warm(new THREE.MeshStandardMaterial({
    map: linen(), color: 0xfffaf0, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.4,
  }));
  panels.forEach(([a, b], i) => {
    const cloth = new THREE.Mesh(panel(a, b, ceiling - 0.018, floor + 0.012, 0.10, i * 2.3 + 1), fabric);
    cloth.castShadow = cloth.receiveShadow = true;
    group.add(cloth);
  });
  parent.add(group);
  return group;
}
