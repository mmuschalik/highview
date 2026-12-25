import * as THREE from 'three';

/** Two soft pools of light on the wall: up to the left and down to the right of the curl. */
function washTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d');
  for (const [x, y, r, a] of [[104, 132, 122, 0.62], [152, 252, 122, 0.62], [128, 192, 128, 0.22]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,214,160,${a})`);
    g.addColorStop(0.35, `rgba(255,214,160,${a * 0.5})`);
    g.addColorStop(0.7, `rgba(255,214,160,${a * 0.12})`);
    g.addColorStop(1, 'rgba(255,214,160,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 384);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Curl plaster wall light, 315 high x 120 x 120: a ribbon making one turn round the globe while it drops.
 * Origin on the wall face at mid height, +z into the room.
 */
export function curlWallLight(warm = (m) => m) {
  const group = new THREE.Group();
  const H = 0.315, R = 0.060, T = 0.005, DROP = 0.150, N = 72;
  const plaster = warm(new THREE.MeshStandardMaterial({ color: 0xf8f4ec, roughness: 0.92, side: THREE.DoubleSide }));
  const lit = new THREE.MeshStandardMaterial({
    color: 0xfff6e6, emissive: 0xffd9a4, emissiveIntensity: 0.75, roughness: 0.92, side: THREE.DoubleSide,
  });
  const at = (t, r, y) => {
    const a = t * Math.PI * 2;
    return [r * Math.sin(a), y, R - r * Math.cos(a)];
  };
  const fall = (t) => DROP * (t - 0.11 * Math.sin(t * Math.PI * 2) / Math.PI);
  const top = (t) => H / 2 - fall(t);
  const bottom = (t) => -H / 2 + DROP - fall(t);
  const strip = (a, b, material, steps = N) => {
    const position = [], index = [];
    for (let i = 0; i <= steps; i++) {
      position.push(...a(i / steps), ...b(i / steps));
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  const inner = R - T;
  strip((t) => at(t, R, top(t)), (t) => at(t, R, bottom(t)), plaster);
  strip((t) => at(t, inner, top(t)), (t) => at(t, inner, bottom(t)), lit);
  strip((t) => at(t, R, top(t)), (t) => at(t, inner, top(t)), plaster);
  strip((t) => at(t, R, bottom(t)), (t) => at(t, inner, bottom(t)), plaster);
  for (const e of [0, 1]) {
    strip((s) => at(e, R, bottom(e) + s * (top(e) - bottom(e))), (s) => at(e, inner, bottom(e) + s * (top(e) - bottom(e))), plaster, 1);
  }

  const globe = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.030, 6, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffdcae, emissiveIntensity: 2.2 }));
  globe.position.z = R;
  group.add(globe);

  const wash = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.08),
    new THREE.MeshBasicMaterial({ map: washTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  wash.position.z = 0.012;
  wash.name = 'Curl_Wash';
  group.add(wash);
  return group;
}
