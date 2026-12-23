import * as THREE from 'three';
import { LightProbeGenerator } from 'three/examples/jsm/lights/LightProbeGenerator.js';
import { XRHandModelFactory } from 'three/examples/jsm/webxr/XRHandModelFactory.js';

/**
 * Standalone VR walk-through (built for Quest 3 / 3S). Loaded only when the browser reports an immersive
 * headset, so nothing here runs on desktop. It draws its own light-weight copy of the model: thousands of
 * objects merged by material, lamps baked into a 3D light grid, one static sun shadow, no post-processing.
 */

const MOODS = [['morning', 'Morning'], ['midday', 'Midday'], ['golden', 'Golden hour'], ['dusk', 'Dusk']];
// Where to stand, and the point to face: [name, x, z, lookX, lookZ]
const PLACES = [
  ['Front path', 21.6, -9.6, 14.4, -6.4],
  ['Foyer', 14.4, -5.3, 14.4, -2.0],
  ['Living', 16.6, -3.4, 18.6, -6.0],
  ['Kitchen', 15.2, -2.0, 13.2, -2.0],
  ['Dining', 18.9, -3.6, 17.2, -1.2],
  ['Deck', 16.4, 1.3, 20.0, 6.0],
  ['Fire pit', 8.6, 7.6, 14.0, 1.5],
  ['Office', 10.1, -6.4, 13.0, -6.5],
  ['Main bath', 6.2, -5.8, 6.2, -7.8],
  ['Bedroom 3', 9.3, -1.0, 7.4, -2.2],
  ['Master', 3.1, -1.0, 0.5, -2.0],
  ['Garage', 3.2, -10.0, 6.4, -11.5],
  ['Street', 30.5, -11.5, 16.0, -5.0],
];

const EYE_HEIGHT = 1.63; // a 175 cm person, whether the wearer is sitting or standing

const REACH = 15; // furthest jump, metres
const TURN_PER_METRE = 5, MOVE_PER_METRE = 4; // left-hand drag: 30 cm sideways turns ~85 degrees, 25 cm pull moves 1 m

// Light grid: covers the house and lit garden at 25 cm.
const GRID = { min: [-0.75, -2.5, -14.75], cell: 0.25, n: [108, 29, 100] };

function indoors(x, y, z) {
  if (y < -0.1 || y > 4.4) return false;
  if (x > 0 && x < 6.6 && z > -14.13 && z < -8.04) return true;
  return x > 0 && x < 20 && z > -8.04 && z < 0 && (x < 13.2 || z > -6.6);
}

function lightGrid() {
  const [nx, ny, nz] = GRID.n, make = () => {
    const t = new THREE.Data3DTexture(new Uint16Array(nx * ny * nz * 4), nx, ny, nz);
    t.type = THREE.HalfFloatType;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.unpackAlignment = 1;
    return t;
  };
  const light = make(), direction = make();
  const sum = new Float32Array(nx * ny * nz * 3), dir = new Float32Array(nx * ny * nz * 4);
  const half = THREE.DataUtils.toHalfFloat, p = new THREE.Vector3();

  function bake(lamps) {
    sum.fill(0); dir.fill(0);
    for (const lamp of lamps) {
      lamp.getWorldPosition(p);
      const reach = lamp.distance || 12, { r, g, b } = lamp.color, power = lamp.intensity;
      if (power <= 0) continue;
      const span = (c, axis) => [
        Math.max(0, Math.floor((c - reach - GRID.min[axis]) / GRID.cell)),
        Math.min(GRID.n[axis] - 1, Math.ceil((c + reach - GRID.min[axis]) / GRID.cell))];
      const [x0, x1] = span(p.x, 0), [y0, y1] = span(p.y, 1), [z0, z1] = span(p.z, 2);
      for (let k = z0; k <= z1; k++) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const dx = p.x - (GRID.min[0] + (i + 0.5) * GRID.cell), dy = p.y - (GRID.min[1] + (j + 0.5) * GRID.cell),
          dz = p.z - (GRID.min[2] + (k + 0.5) * GRID.cell), d = Math.hypot(dx, dy, dz);
        if (d >= reach) continue;
        // three.js point-light falloff, softened at the lamp itself where the grid is too coarse
        const e = power / Math.max(d ** lamp.decay, 0.12) * (1 - (d / reach) ** 4) ** 2;
        const at = (k * ny + j) * nx + i;
        sum[at * 3] += r * e; sum[at * 3 + 1] += g * e; sum[at * 3 + 2] += b * e;
        const w = e / Math.max(d, 0.1);
        dir[at * 4] += dx * w; dir[at * 4 + 1] += dy * w; dir[at * 4 + 2] += dz * w; dir[at * 4 + 3] += e;
      }
    }
    const A = light.image.data, B = direction.image.data;
    for (let k = 0, at = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, at++) {
      const total = dir[at * 4 + 3] || 1;
      for (let c = 0; c < 3; c++) {
        A[at * 4 + c] = half(sum[at * 3 + c]);
        B[at * 4 + c] = half(dir[at * 4 + c] / total);
      }
      A[at * 4 + 3] = half(indoors(...[i, j, k].map((v, a) => GRID.min[a] + (v + 0.5) * GRID.cell)) ? 1 : 0);
    }
    light.needsUpdate = direction.needsUpdate = true;
  }
  return { light, direction, bake };
}

// Bark-and-blade scale variation, repeated across the ground.
function groundDetail() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#707070';
  g.fillRect(0, 0, 512, 512);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * 512, y = rnd() * 512, a = rnd() * Math.PI, v = 60 + rnd() * 150 | 0, l = 8 + rnd() * 16, w = 2 + rnd() * 4;
    g.fillStyle = `rgb(${v},${v},${v})`;
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      if (x + ox < -20 || x + ox > 532 || y + oy < -20 || y + oy > 532) continue;
      g.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x + ox, y + oy);
      g.fillRect(-l / 2, -w / 2, l, w);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Floor-plan map of what stands at chest height indoors, so a jump stops at walls. Glass is left out,
// and doors are open in VR, so doorways and the deck slider stay clear.
function wallMap() {
  const x0 = -0.6, z0 = -14.8, cell = 0.1, nx = 214, nz = 156, height = 1.2, grid = new Uint8Array(nx * nz);
  const cellAt = (x, z) => {
    const i = Math.floor((x - x0) / cell), k = Math.floor((z - z0) / cell);
    return i < 0 || k < 0 || i >= nx || k >= nz ? -1 : k * nx + i;
  };
  return {
    add(position, index) {
      for (let t = 0; t < index.length; t += 3) {
        const cross = [];
        for (let e = 0; e < 3; e++) {
          const a = index[t + e] * 3, b = index[t + (e + 1) % 3] * 3, ya = position[a + 1] - height, yb = position[b + 1] - height;
          if (ya < 0 === yb < 0) continue;
          const f = ya / (ya - yb);
          cross.push(position[a] + (position[b] - position[a]) * f, position[a + 2] + (position[b + 2] - position[a + 2]) * f);
        }
        if (cross.length < 4) continue;
        const [ax, az, bx, bz] = cross, steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (cell / 2)) || 1;
        for (let n = 0; n <= steps; n++) {
          const at = cellAt(ax + (bx - ax) * n / steps, az + (bz - az) * n / steps);
          if (at >= 0) grid[at] = 1;
        }
      }
    },
    blocked: (x, z) => { const at = cellAt(x, z); return at >= 0 && grid[at] === 1; },
  };
}

function shown(o) {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/** Rebuild the visible model as a small number of merged meshes. */
function mergeModel(source, landscape, grid) {
  const buckets = new Map(), synced = [], materials = new Map();
  const uniforms = {
    lampLight: { value: grid.light }, lampDir: { value: grid.direction },
    gridMin: { value: new THREE.Vector3(...GRID.min) },
    gridSize: { value: new THREE.Vector3(...GRID.n).multiplyScalar(GRID.cell) },
    detailMap: { value: null },
  };

  const patch = (material, ground = false, leafy = false) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = 'varying vec3 vAt;\nvarying vec3 vOut;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvAt = position; vOut = normal;'); // merged geometry is already in world space
      let f = `varying vec3 vAt;\nvarying vec3 vOut;
        uniform sampler3D lampLight, lampDir;\nuniform vec3 gridMin, gridSize;\nuniform sampler2D detailMap;\n` + shader.fragmentShader;
      f = f.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
        {
          vec3 facing = normalize(vOut) * faceDirection;
          vec3 cell = (vAt + facing * 0.17 - gridMin) / gridSize;
          if (all(greaterThan(cell, vec3(0.0))) && all(lessThan(cell, vec3(1.0)))) {
            vec4 lamp = texture(lampLight, cell);
            vec3 toward = texture(lampDir, cell).xyz;
            // Sky light turns warm-neutral indoors, as on desktop.
            irradiance = mix(irradiance, dot(irradiance, vec3(0.299, 0.587, 0.114)) * vec3(1.0, 0.96, 0.90), lamp.a);
            // Soft falloff: a hard cut-off shows as an edge wherever lamps from two rooms overlap.
            float turned = 0.5 + 0.5 * dot(facing, toward);
            irradiance += lamp.rgb * turned * turned;
          }
        }`);
      // The light probe already supplies diffuse sky light.
      f = f.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps
        .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', ''));
      // Leaves are lit from above whichever side faces you, and stay free of self-shadow stripes.
      if (leafy) f = f.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal = normalize(vNormal);`);
      if (ground) f = f.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb *= 0.35 + 1.45 * texture2D(detailMap, vAt.xz * 0.9).r;`);
      shader.fragmentShader = f;
    };
    material.customProgramCacheKey = () => ground ? 'vr-ground' : leafy ? 'vr-leaf' : 'vr';
    return material;
  };

  // Simplest material that still looks right. `tint` buckets carry colour per vertex and share one material.
  const classify = (m, zone) => {
    const leafy = zone === 'site' && m.side === THREE.DoubleSide && !m.transparent;
    const glow = m.emissive && (m.emissiveMap || m.emissive.getHex() !== 0 && m.emissiveIntensity > 0);
    const metal = m.metalness > 0.4, shiny = !metal && m.roughness < 0.35;
    if (m.isMeshStandardMaterial && !m.map && !m.transparent && !m.alphaTest && !m.transmission && !glow) {
      const rough = metal ? (m.roughness < 0.22 ? 0.14 : m.roughness < 0.45 ? 0.32 : 0.55) : shiny ? 0.25 : 1;
      return { key: `tint|${leafy}|${metal}|${rough}|${m.side}|${m.polygonOffset ? m.polygonOffsetFactor : 0}`, tint: true, metal, rough, leafy };
    }
    return { key: m.uuid + leafy, metal, rough: m.roughness, leafy };
  };
  const convert = (m, kind) => {
    if (materials.has(kind.key)) return materials.get(kind.key);
    let out;
    if (m.isMeshBasicMaterial) {
      out = m.clone();
      synced.push([m, out]);
    } else {
      const common = {
        side: m.side, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits,
      };
      if (kind.tint) common.vertexColors = true;
      else {
        Object.assign(common, {
          color: m.color.clone(), map: m.map, alphaMap: m.alphaMap, alphaTest: m.alphaTest,
          emissive: m.emissive.clone(), emissiveIntensity: m.emissiveIntensity, emissiveMap: m.emissiveMap,
          transparent: m.transparent || m.transmission > 0, opacity: m.transmission > 0 ? 0.25 : m.opacity, depthWrite: m.depthWrite && !(m.transmission > 0),
        });
      }
      const glossy = kind.metal || kind.rough < 0.35;
      out = glossy
        ? new THREE.MeshStandardMaterial({ ...common, roughness: kind.rough, metalness: kind.metal ? 0.9 : 0 })
        : new THREE.MeshLambertMaterial(common);
      if (!kind.tint) synced.push([m, out]);
      patch(out, m.userData.vrGround, kind.leafy);
    }
    materials.set(kind.key, out);
    return out;
  };

  const matrix = new THREE.Matrix4(), instance = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3(), v = new THREE.Vector3();
  const add = (mesh, material, start, count, world, zone) => {
    const { position, normal, uv } = mesh.geometry.attributes, index = mesh.geometry.index;
    if (!normal) return;
    const kind = classify(material, zone), casts = mesh.castShadow && !material.transparent;
    const key = `${zone}|${casts}|${mesh.renderOrder}|${kind.key}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, b = { material: convert(material, kind), casts, leafy: kind.leafy, order: mesh.renderOrder, position: [], normal: [], uv: [], color: kind.tint ? [] : null, index: [] });
    normalMatrix.getNormalMatrix(world);
    const flip = world.determinant() < 0, seen = new Map();
    const vertex = (i) => {
      let at = seen.get(i);
      if (at !== undefined) return at;
      seen.set(i, at = b.position.length / 3);
      v.fromBufferAttribute(position, i).applyMatrix4(world); b.position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      if (kind.leafy) v.set(v.x * 0.5, Math.abs(v.y) + 0.6, v.z * 0.5).normalize();
      b.normal.push(v.x, v.y, v.z);
      if (b.color) b.color.push(material.color.r, material.color.g, material.color.b);
      else b.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      return at;
    };
    for (let t = start; t < start + count; t += 3) {
      const [i, j, k] = [t, t + 1, t + 2].map(n => vertex(index ? index.getX(n) : n));
      if (flip) b.index.push(i, k, j); else b.index.push(i, j, k);
    }
  };

  const mirror = new THREE.MeshStandardMaterial({ color: 0x8f8b84, roughness: 1 });
  source.updateMatrixWorld(true);
  source.traverse((o) => {
    if (!o.isMesh || !shown(o)) return;
    for (let p = o; p; p = p.parent) if (p === landscape || p.name === 'Sky') return;
    if (o.material.isShaderMaterial && !o.isReflector) return;
    const g = o.geometry, total = g.index ? g.index.count : g.attributes.position.count;
    const parts = Array.isArray(o.material)
      ? g.groups.map(p => [o.material[p.materialIndex], p.start, Math.min(p.count, total - p.start)])
      : [[o.isReflector ? mirror : o.material, 0, total]];
    for (let n = 0; n < (o.isInstancedMesh ? o.count : 1); n++) {
      matrix.copy(o.matrixWorld);
      if (o.isInstancedMesh) { o.getMatrixAt(n, instance); matrix.multiply(instance); }
      // Three zones, so rooms and garden behind you are skipped.
      const x = matrix.elements[12], z = matrix.elements[14];
      const zone = x > 0 && x < 13.15 && z < 0.3 && z > -14.3 ? 'west' : x >= 13.15 && x < 20.3 && z < 0.3 && z > -8.2 ? 'east' : 'site';
      for (const [material, start, count] of parts) if (material?.visible) add(o, material, start, count, matrix, zone);
    }
  });

  const group = new THREE.Group(), walls = wallMap();
  for (const [key, b] of buckets) {
    if (!key.startsWith('site') && !b.material.transparent) walls.add(b.position, b.index);
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
      if (b[name]?.length) g.setAttribute(name, new THREE.Float32BufferAttribute(b[name], size));
    }
    g.setIndex(b.index);
    const mesh = new THREE.Mesh(g, b.material);
    mesh.castShadow = b.casts;
    mesh.receiveShadow = !b.material.isMeshBasicMaterial && !b.leafy;
    mesh.renderOrder = b.order;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }

  // The land draws straight to the headset, so it needs the tone mapping desktop applies afterwards.
  let land;
  for (const o of landscape.children) {
    if (!land) {
      land = o.material.clone();
      land.uniforms = o.material.uniforms; // stays in step with the time of day
      land.fragmentShader = land.fragmentShader.replace(/\}\s*$/, '#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}');
    }
    let copy;
    if (o.isInstancedMesh) {
      copy = new THREE.InstancedMesh(o.geometry.attributes.position.count > 1000 ? lightCrown() : o.geometry, land, o.count);
      copy.instanceMatrix = o.instanceMatrix;
      copy.instanceColor = o.instanceColor;
    } else copy = new THREE.Mesh(o.geometry, land);
    group.add(copy);
  }
  return { group, synced, uniforms, walls };
}

function lightCrown() {
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, v = new THREE.Vector3();
  g.setAttribute('normal', p.clone());
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(0.88 + 0.16 * Math.sin(4.3 * v.x + 1) * Math.cos(3.7 * v.z - 2 * v.y) + 0.09 * Math.sin(9 * v.y + 7 * v.x));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  for (const name of ['tint', 'cover']) g.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(p.count * 3), 3));
  return g;
}

// Floating button panel, worked by pointing and pinching (or pulling a trigger).
const BUTTONS = [
  ['left', '\u25C0  Turn left'], ['right', 'Turn right  \u25B6'], ['around', 'Turn around'], ['time', 'Time of day'],
  ['previous', 'Previous place'], ['next', 'Next place'], ['height', 'Reset height'], ['exit', 'Leave VR'],
];
function menuPanel() {
  const width = 1200, height = 490, top = 92, w = width / 4, h = 169;
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66 * height / width),
    new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, fog: false, depthTest: false }));
  mesh.renderOrder = 20;
  let title = '', hot = null;
  const draw = () => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, width, height);
    g.fillStyle = 'rgba(22,24,27,0.90)';
    g.beginPath(); g.roundRect(0, 0, width, height, 36); g.fill();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#f0b27c';
    g.font = '600 40px system-ui, sans-serif';
    g.fillText(title, width / 2, 50);
    g.font = '400 28px system-ui, sans-serif';
    g.fillStyle = '#c9c6c0';
    g.fillText('Right hand: pinch to jump   \u00B7   Left hand: pinch and drag to turn or move', width / 2, height - 30);
    g.font = '500 34px system-ui, sans-serif';
    BUTTONS.forEach(([id, text], i) => {
      const x = i % 4 * w, y = top + Math.floor(i / 4) * h;
      g.fillStyle = id === hot ? '#d9853f' : id === 'exit' ? '#6b2f2a' : '#3a3e44';
      g.beginPath(); g.roundRect(x + 12, y + 8, w - 24, h - 24, 22); g.fill();
      g.fillStyle = '#ffffff';
      g.fillText(text, x + w / 2, y + h / 2 - 4);
    });
    map.needsUpdate = true;
  };
  return {
    mesh,
    setTitle: (text) => { title = text; draw(); },
    highlight: (id) => { if (id !== hot) { hot = id; draw(); } },
    at: (uv) => {
      const y = (1 - uv.y) * height - top;
      return y < 0 || y >= h * 2 ? null : BUTTONS[Math.min(1, Math.floor(y / h)) * 4 + Math.min(3, Math.floor(uv.x * 4))][0];
    },
  };
}

export function addVR({ renderer, scene, landscape, lighting, floorY, prepare, restore, setMood, getMood, button }) {
  let world = null, session = null;

  function build() {
    const vr = new THREE.Scene();
    vr.fog = scene.fog;
    const grid = lightGrid();
    scene.traverse(o => { if (o.isMesh && o.material.name === 'terrain') o.material.userData.vrGround = true; });
    const model = mergeModel(scene, landscape, grid);
    model.uniforms.detailMap.value = groundDetail();
    vr.add(model.group);

    const from = {};
    const lamps = [];
    scene.traverse(o => {
      if (o.isDirectionalLight) from.sun = o;
      if (o.isHemisphereLight) from.hemi = o;
      if (o.isPointLight) lamps.push(o);
    });
    const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(), probe = new THREE.LightProbe();
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    const { left, right, top, bottom, near, far } = from.sun.shadow.camera;
    Object.assign(sun.shadow.camera, { left, right, top, bottom, near, far });
    sun.target.position.copy(from.sun.target.position);
    vr.add(sun, sun.target, hemi, probe);

    // Sky as a picture instead of a per-pixel calculation.
    const skyScene = new THREE.Scene(), sky = scene.getObjectByName('Sky').clone();
    sky.visible = true;
    const earth = new THREE.Mesh(new THREE.CircleGeometry(400, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ fog: false }));
    earth.position.y = -8;
    skyScene.add(sky, earth);
    const target = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
    const eye = new THREE.CubeCamera(0.1, 2000, target);
    vr.background = target.texture;

    async function refresh() {
      sun.color.copy(from.sun.color); sun.intensity = from.sun.intensity; sun.position.copy(from.sun.position);
      hemi.color.copy(from.hemi.color); hemi.groundColor.copy(from.hemi.groundColor); hemi.intensity = from.hemi.intensity;
      vr.environment = scene.environment;
      vr.environmentIntensity = scene.environmentIntensity;
      for (const [a, b] of model.synced) {
        b.color.copy(a.color);
        if (!(a.transmission > 0)) b.opacity = a.opacity;
        if (a.emissive && b.emissive) { b.emissive.copy(a.emissive); b.emissiveIntensity = a.emissiveIntensity; }
      }
      grid.bake(lamps.filter(shown));
      earth.material.color.setHex(getMood() === 'dusk' ? 0x221d18 : 0x5c4f3d);
      eye.update(renderer, skyScene);
      renderer.shadowMap.needsUpdate = true;
      const measured = await LightProbeGenerator.fromCubeRenderTarget(renderer, target);
      probe.sh.copy(measured.sh);
      probe.intensity = scene.environmentIntensity;
    }

    const camera = new THREE.PerspectiveCamera(70, 1, 0.08, 45000);
    const rig = new THREE.Group();
    rig.add(camera);
    vr.add(rig);

    const marker = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xf0a060, toneMapped: false, transparent: true, opacity: 0.9, depthTest: false, fog: false }));
    marker.renderOrder = 10;
    const arc = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(61 * 3), 3)),
      new THREE.LineBasicMaterial({ color: 0xf0a060, toneMapped: false, fog: false }));
    arc.frustumCulled = false;
    marker.visible = arc.visible = false;
    vr.add(marker, arc);

    const menu = menuPanel();
    rig.add(menu.mesh);
    const handModels = new XRHandModelFactory();
    const hands = [0, 1].map((i) => {
      const ray = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), hand = renderer.xr.getHand(i);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.08, 4, 10).rotateX(Math.PI / 2 - 0.5), new THREE.MeshBasicMaterial({ color: 0x3a3d42 }));
      grip.add(body);
      hand.add(handModels.createHandModel(hand, 'spheres'));
      rig.add(ray, grip, hand);
      ray.addEventListener('connected', (e) => {
        ray.userData.source = e.data;
        body.visible = !e.data.hand;
        if (e.data.handedness === 'right') pointer = ray;
      });
      ray.addEventListener('disconnected', () => {
        ray.userData.source = null;
        if (aiming === ray) aiming = null;
        if (pointer === ray) pointer = null;
        if (drag?.ray === ray) drag = null;
      });
      ray.addEventListener('selectstart', () => {
        const button = pointAt(ray);
        if (button) press(button);
        else if (button === null) return;
        else if (ray.userData.source?.handedness === 'left') drag = { ray, hand, grip, last: null, x: 0, z: 0, mode: null };
        else aiming = ray;
      });
      ray.addEventListener('selectend', () => {
        if (drag?.ray === ray) drag = null;
        if (aiming !== ray) return;
        if (landing) moveTo(landing.x, landing.z);
        aiming = null;
      });
      return ray;
    });

    let pointer = null, aiming = null, landing = null, place = 0, turned = false, floor = 0;
    let lift = 0, menuYaw = 0, chasing = false, age = 0;
    const raycaster = new THREE.Raycaster();
    let menuHit = null, drag = null, reach = 0;
    const head = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion();
    const pressed = new Map();
    // Left hand: grab the world. Sideways turns, pulling or pushing moves; whichever starts first wins.
    function dragWorld() {
      const at = drag.ray.userData.source?.hand ? drag.hand.joints?.wrist : drag.grip;
      if (!at?.visible) return;
      if (!drag.last) { drag.last = at.position.clone(); return; }
      const dx = at.position.x - drag.last.x, dz = at.position.z - drag.last.z;
      drag.last.copy(at.position);
      // Measured against where the wearer is facing.
      a.set(0, 0, -1).applyQuaternion(camera.quaternion).setY(0).normalize();
      const side = dx * -a.z + dz * a.x, ahead = dx * a.x + dz * a.z;
      drag.x += side; drag.z += ahead;
      if (!drag.mode && Math.hypot(drag.x, drag.z) > 0.025) drag.mode = Math.abs(drag.x) >= Math.abs(drag.z) ? 'turn' : 'move';
      if (drag.mode === 'turn') turn(side * TURN_PER_METRE); // the room follows the hand
      if (drag.mode === 'move') {
        camera.getWorldDirection(a).setY(0).normalize();
        rig.position.addScaledVector(a, -ahead * MOVE_PER_METRE);
      }
    }
    // Button under the ray; null on the panel but between buttons; undefined when it misses the panel.
    function pointAt(ray) {
      menuHit = null;
      if (!menu.mesh.visible) return undefined;
      ray.updateWorldMatrix(true, false);
      menu.mesh.updateWorldMatrix(true, false);
      raycaster.setFromXRController(ray);
      menuHit = raycaster.intersectObject(menu.mesh, false)[0] ?? null;
      return menuHit ? menu.at(menuHit.uv) : undefined;
    }
    function press(id) {
      if (id === 'left') turn(Math.PI / 6);
      if (id === 'right') turn(-Math.PI / 6);
      if (id === 'around') turn(Math.PI);
      if (id === 'previous') goTo(place - 1);
      if (id === 'next') goTo(place + 1);
      if (id === 'time') nextTime();
      if (id === 'height') setHeight();
      if (id === 'exit') session?.end();
    }
    function nextTime() {
      setMood(MOODS[(MOODS.findIndex(m => m[0] === getMood()) + 1) % MOODS.length][0]);
      refresh();
      describe();
    }
    // Raise or lower the wearer so their eyes sit at standing height from however they are now.
    function setHeight() {
      lift = EYE_HEIGHT - camera.position.y;
      rig.position.y = floor + lift;
    }
    // Keep the panel low in front, swinging round only when the wearer has clearly turned away.
    function placeMenu(dt, snap = false) {
      a.set(0, 0, -1).applyQuaternion(camera.quaternion);
      if (Math.hypot(a.x, a.z) > 0.35) {
        const off = Math.atan2(Math.sin(Math.atan2(-a.x, -a.z) - menuYaw), Math.cos(Math.atan2(-a.x, -a.z) - menuYaw));
        if (Math.abs(off) > 0.8) chasing = true;
        if (chasing) menuYaw += off * (snap ? 1 : Math.min(1, dt * 5));
        if (Math.abs(off) < 0.06) chasing = false;
      }
      b.set(0, -0.48, -0.8).applyAxisAngle(THREE.Object3D.DEFAULT_UP, menuYaw).add(camera.position);
      menu.mesh.position.lerp(b, snap ? 1 : Math.min(1, dt * 6));
      menu.mesh.rotation.set(-0.52, menuYaw, 0, 'YXZ');
    }

    function moveTo(x, z) {
      camera.getWorldPosition(head);
      rig.position.x += x - head.x;
      rig.position.z += z - head.z;
      floor = floorY(x, z);
      rig.position.y = floor + lift;
    }
    function turn(angle) {
      camera.getWorldPosition(head);
      rig.position.sub(head).applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle).add(head);
      rig.rotation.y += angle;
      rig.updateMatrixWorld(true);
    }
    function goTo(n) {
      place = (n + PLACES.length) % PLACES.length;
      const [, x, z, lx, lz] = PLACES[place];
      camera.getWorldDirection(a);
      turn(Math.atan2(-(lx - x), -(lz - z)) - Math.atan2(-a.x, -a.z));
      moveTo(x, z);
      setHeight();
      describe();
    }
    function describe() {
      const mood = MOODS.find(m => m[0] === getMood())?.[1] ?? '';
      menu.setTitle(`${PLACES[place][0]}  \u00B7  ${mood}`);
    }

    function tick(dt) {
      // Tracking can take a moment to settle after the session opens.
      if (age < 1 && (age += dt) >= 1) { setHeight(); placeMenu(dt, true); }
      placeMenu(dt);
      camera.getWorldPosition(head);
      for (const ray of hands) {
        const { gamepad, handedness } = ray.userData.source ?? {};
        if (!gamepad || ray.userData.source.hand) continue;
        const [sx, sy] = [gamepad.axes[2] ?? 0, gamepad.axes[3] ?? 0];
        if (handedness === 'left' && Math.hypot(sx, sy) > 0.15) {
          camera.getWorldDirection(a).setY(0).normalize();
          b.crossVectors(a, THREE.Object3D.DEFAULT_UP);
          rig.position.addScaledVector(a, -sy * 1.6 * dt).addScaledVector(b, sx * 1.6 * dt);
        }
        if (handedness === 'right') {
          if (Math.abs(sx) > 0.7 && !turned) { turn(-Math.sign(sx) * Math.PI / 6); turned = true; }
          if (Math.abs(sx) < 0.3) turned = false;
        }
        const hit = (n) => {
          const key = handedness + n, now = !!gamepad.buttons[n]?.pressed, was = pressed.get(key);
          pressed.set(key, now);
          return now && !was;
        };
        const low = hit(4), high = hit(5);
        hit(1);
        if (handedness === 'right' && low) {
          nextTime();
        }
        if (handedness === 'left' && low) menu.mesh.visible = !menu.mesh.visible;
        if (high) goTo(place + (handedness === 'right' ? 1 : -1));
      }
      if (pressed.get('left1') && pressed.get('right1')) session?.end();

      if (drag) dragWorld();

      // Stand on whatever floor is underfoot: rooms, stairs, deck or garden.
      camera.getWorldPosition(head);
      floor = floorY(head.x, head.z);
      rig.position.y += (floor + lift - rig.position.y) * Math.min(1, dt * 10);

      // The right hand's line is always on: straight to a menu button, otherwise curving to the floor it points at.
      arc.visible = marker.visible = false;
      landing = null;
      const left = drag ? undefined : hands.find(h => h.userData.source?.handedness === 'left' && h.visible);
      const leftButton = left && pointAt(left);
      const ray = pointer;
      const button = ray?.userData.source && ray.visible && !aiming ? pointAt(ray) : undefined;
      menu.highlight(button ?? leftButton ?? null);
      if (!ray?.userData.source || !ray.visible) return;
      const points = arc.geometry.attributes.position;
      ray.getWorldPosition(a);
      if (button !== undefined) {
        points.setXYZ(0, a.x, a.y, a.z);
        points.setXYZ(1, menuHit.point.x, menuHit.point.y, menuHit.point.z);
        points.needsUpdate = true;
        arc.geometry.setDrawRange(0, 2);
        arc.visible = true;
        return;
      }
      b.set(0, 0, -1).applyQuaternion(ray.getWorldQuaternion(q));
      const flat = Math.hypot(b.x, b.z);
      if (flat < 0.05 || b.y > 0.6) { reach = 0; return; } // straight down, or up at the sky
      const slope = b.y / flat, ux = b.x / flat, uz = b.z / flat;
      let far = 0;
      for (; far < REACH; far += 0.05) {
        const x = a.x + ux * far, z = a.z + uz * far;
        if (x < -38 || x > 58 || z < -42 || z > 44) break;
        if (far > 0.25 && model.walls.blocked(x, z)) { far = Math.max(0, far - 0.4); break; }
        if (a.y + slope * far <= floorY(x, z)) break;
      }
      // Steady the far end, where a small hand tremor moves the spot a long way. Never past a wall.
      reach = reach ? Math.min(far, reach + (far - reach) * Math.min(1, dt * 12)) : far;
      const x = a.x + ux * reach, z = a.z + uz * reach, y = floorY(x, z);
      landing = { x, z };
      marker.position.set(x, y + 0.03, z);
      const rise = 0.1 + reach * 0.06;
      for (let n = 0; n < points.count; n++) {
        const t = n / (points.count - 1);
        points.setXYZ(n, a.x + (x - a.x) * t, a.y + (y - a.y) * t + 4 * rise * t * (1 - t), a.z + (z - a.z) * t);
      }
      points.needsUpdate = true;
      arc.geometry.setDrawRange(0, points.count);
      arc.visible = marker.visible = true;
      marker.scale.setScalar((aiming ? 1.25 : 1) * (1 + reach * 0.05));
      marker.material.opacity = aiming ? 1 : 0.55;
    }
    function begin() { age = 0; goTo(0); placeMenu(0, true); }
    return { scene: vr, camera, rig, refresh, tick, goTo, begin, menu, walls: model.walls, get landing() { return landing; }, get lift() { return lift; } };
  }

  async function enter() {
    if (session) return session.end();
    button.disabled = true;
    button.textContent = 'Preparing…';
    try {
      // Asked for first: the browser only allows it straight after a click.
      session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] });
    } catch (error) {
      console.error('VR could not start:', error);
      button.textContent = 'VR unavailable';
      button.disabled = false;
      return;
    }
    const shadowType = renderer.shadowMap.type;
    let ended = false;
    session.addEventListener('end', () => {
      ended = true;
      session = null;
      renderer.setAnimationLoop(null);
      renderer.xr.enabled = false;
      renderer.shadowMap.type = shadowType;
      button.textContent = 'Enter VR';
      button.disabled = false;
      renderer.resetState(); // start desktop drawing from a clean slate
      restore();
    });
    try {
      prepare();
      renderer.shadowMap.type = THREE.PCFShadowMap;
      await world.refresh();
      if (ended) return;
      renderer.xr.enabled = true;
      renderer.xr.setReferenceSpaceType('local-floor');
      await renderer.xr.setSession(session);
      renderer.xr.setFoveation(1);
      button.textContent = 'Leave VR';
      button.disabled = false;
      let last = 0, placed = false;
      renderer.setAnimationLoop((time) => {
        const dt = last ? Math.min(0.05, (time - last) / 1000) : 0;
        last = time;
        // The first frame supplies the head position; start outside the front door after that.
        if (placed) world.tick(dt);
        renderer.render(world.scene, world.camera);
        if (!placed) { placed = true; world.begin(); }
      });
    } catch (error) {
      console.error('VR stopped:', error);
      session?.end();
    }
  }
  button.addEventListener('click', enter);

  // Build while the page is still settling, so the headset is not left waiting after the click.
  button.disabled = true;
  button.textContent = 'Preparing VR…';
  setTimeout(() => {
    prepare();
    try { world = build(); } catch (error) { console.error('VR model failed:', error); }
    restore();
    button.disabled = !world;
    button.textContent = world ? 'Enter VR' : 'VR unavailable';
  }, 300);
  return { get world() { return world; } };
}
