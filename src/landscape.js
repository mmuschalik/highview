import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import data from './landscapeData.json';
import { terrainHeight } from './terrain.js';
import { gradeStreets, courtBulb, smooth } from './streets.js';

/**
 * The real country around 6 Highview Court: land shape, Tamar, Riverside's houses and trees.
 * Baked by tools/bakeLandscape.py from theLIST (© State of Tasmania) and AWS Terrain Tiles.
 */

// `clear` is the distance over which haze hides ~63% of a surface.
const MOODS = {
  golden: { sun: 0xffd2a0, power: 3.2, sky: 0x9dafc2, haze: 0xb9c5cb, clear: 15000 },
  midday: { sun: 0xfff2e0, power: 2.7, sky: 0xa9bfd4, haze: 0xb7cad9, clear: 19000 },
  dusk: { sun: 0xff9a62, power: 1.5, sky: 0x5c6c8c, haze: 0x55647e, clear: 12000, shadow: 1 },
};

// Edge of the detailed site terrain (textures.js splat bounds).
const SITE = { x0: -40, x1: 60, z0: -44, z1: 46 };
const outside = (x, z) => Math.hypot(Math.max(SITE.x0 - x, 0, x - SITE.x1), Math.max(SITE.z0 - z, 0, z - SITE.z1));

// Ease from the modelled site levels to the surveyed land over the first 90 m.
function settle(x, z, y) {
  // Sit just under the site terrain and the road surface.
  return gradeStreets(x, z, blend(x, z, y)) - 0.28 + 0.14 * smooth(2, 14, outside(x, z));
}
function blend(x, z, y) {
  const d = outside(x, z);
  if (d > 90) return y;
  const t = d / 90, s = t * t * (3 - 2 * t);
  const edge = terrainHeight(THREE.MathUtils.clamp(x, SITE.x0, SITE.x1), THREE.MathUtils.clamp(z, SITE.z0, SITE.z1), false);
  return edge * (1 - s) + y * s;
}

const VERTEX = `
  attribute vec3 tint;
  attribute vec3 cover; // tree cover, built-up, material (0 land, 1 solid, 2 foliage, 3 water)
  varying vec3 vPos, vNormal, vTint, vCover;
  void main() {
    vec4 p = vec4(position, 1.0);
    vNormal = normal;
    vTint = tint;
    vCover = cover;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      vNormal = mat3(instanceMatrix) * normal;
      vTint = instanceColor;
      vCover = vec3(0.0, 0.0, 2.0);
    #endif
    vPos = (modelMatrix * p).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
  }`;

const FRAGMENT = `
  uniform vec3 sunDir, sun, sky, haze;
  uniform float clearDist, waterY, shadow;
  uniform sampler2D roads;
  varying vec3 vPos, vNormal, vTint, vCover;
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }
  void main() {
    vec3 toEye = cameraPosition - vPos;
    float dist = length(toEye);
    vec3 n = normalize(vNormal);
    float lit = max(0.0, dot(n, sunDir));
    // At dusk the western hill already shades Riverside, but not the far side of the valley.
    float reach = mix(1.0, smoothstep(900.0, 3000.0, dist), shadow);
    lit *= reach;
    vec3 col;
    if (vCover.z > 2.5) {
      // Silty tidal water, mostly mirroring the sky at these low angles.
      float glance = pow(1.0 - clamp(toEye.y / dist, 0.0, 1.0), 4.0);
      col = mix(vec3(0.10, 0.085, 0.06) * (sun * 0.35 + sky), haze * 0.82, 0.25 + 0.6 * glance);
    } else {
      vec3 albedo = vTint;
      float shade = 1.0;
      if (vCover.z < 0.5) {
        float footprint = length(fwidth(vPos.xz));
        float broad = noise(vPos.xz * 0.006), mid = noise(vPos.xz * 0.045);
        float fine = mix(0.5, noise(vPos.xz * 0.6), 1.0 - smoothstep(0.6, 2.5, footprint));
        float rl = vPos.y - waterY;
        vec3 grass = mix(vec3(0.105, 0.125, 0.045), vec3(0.23, 0.205, 0.095), 0.65 * broad + 0.35 * mid);
        // Low river flats: green pasture grading into reeds and mud at the water.
        grass = mix(grass, mix(vec3(0.085, 0.125, 0.04), vec3(0.15, 0.16, 0.06), mid), 1.0 - smoothstep(6.0, 16.0, rl));
        grass = mix(vec3(0.16, 0.125, 0.075), grass, smoothstep(0.6, 2.6, rl + mid));
        vec3 streets = mix(vec3(0.095, 0.115, 0.05), vec3(0.145, 0.15, 0.085), smoothstep(0.35, 0.8, noise(vPos.xz * 0.07)));
        // Past the modelled houses, suggest roofs with house-sized flecks.
        vec2 lot = floor(vPos.xz / vec2(24.0, 19.0));
        float pick = hash(lot);
        vec3 roof = pick < 0.35 ? vec3(0.42, 0.41, 0.39) : pick < 0.6 ? vec3(0.17, 0.10, 0.08) : pick < 0.8 ? vec3(0.10, 0.11, 0.12) : vec3(0.04, 0.055, 0.03);
        streets = mix(streets, roof, 0.75 * smoothstep(1600.0, 1800.0, dist));
        vec3 bush = mix(vec3(0.022, 0.034, 0.016), vec3(0.06, 0.075, 0.034), mid);
        // Beyond the photographed area, high country is forest.
        float trees = clamp(vCover.x * 1.5 + smoothstep(1500.0, 3500.0, dist) * smoothstep(35.0, 170.0, rl + 60.0 * (broad - 0.5)), 0.0, 1.0);
        trees = smoothstep(0.3, 0.7, trees + 0.7 * (noise(vPos.xz * 0.02) - 0.5));
        albedo = mix(mix(grass, streets, vCover.y), bush, trees) * (0.8 + 0.4 * fine);
        vec2 map = vPos.xz / ROAD_SPAN + 0.5;
        if (map == clamp(map, 0.0, 1.0)) albedo = mix(albedo, vec3(0.052, 0.058, 0.066), smoothstep(0.25, 0.7, texture2D(roads, map).r));
      } else if (vCover.z > 1.5) {
        float leaves = noise(vPos.xz * 2.3 + vPos.y * 1.7) * 0.6 + noise(vPos.zy * 5.1 + vPos.x) * 0.4;
        shade = (0.45 + 0.55 * smoothstep(-0.7, 0.7, n.y)) * mix(1.0, 0.45 + 1.1 * leaves, 1.0 - smoothstep(0.15, 0.7, length(fwidth(vPos))));
        lit = 0.3 * reach + 0.7 * lit;
      }
      col = albedo * shade * (sun * lit + sky * (0.75 + 0.35 * n.y));
    }
    col = mix(col, haze, 1.0 - exp(-dist / clearDist));
    gl_FragColor = vec4(col, 1.0);
  }`;

function landGeometry() {
  const { centre, bearings, r0, growth, rows, heights, forest, urban } = data;
  const position = [], cover = [], index = [], skip = [];
  for (let i = 0; i < bearings; i++) {
    const a = i / bearings * Math.PI * 2;
    for (let j = 0; j < rows; j++) {
      const r = r0 * growth ** j, k = i * rows + j;
      const x = centre[0] + r * Math.cos(a), z = centre[1] + r * Math.sin(a);
      const inner = x > SITE.x0 + 4 && x < SITE.x1 - 4 && z > SITE.z0 + 4 && z < SITE.z1 - 4;
      skip.push(inner);
      position.push(x, settle(x, z, heights[k] / 10), z);
      cover.push(forest[k] / 9, Math.min(1, urban[k] / 8), 0);
    }
  }
  for (let i = 0; i < bearings; i++) {
    for (let j = 1; j < rows; j++) {
      const b = i * rows + j, d = (i + 1) % bearings * rows + j, a = b - 1, c = d - 1;
      if (skip[a] && skip[b] && skip[c] && skip[d]) continue; // leave the subfloor excavation open
      index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('cover', new THREE.Float32BufferAttribute(cover, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(new Float32Array(position.length), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const WALLS = [0xb8aa95, 0x96705c, 0x85675a, 0xc9c2b4, 0xd6d0c4, 0x9c9488, 0xb09a7c].map(c => new THREE.Color(c));
const ROOFS = [0x4a4d52, 0x6a4c43, 0x3c4046, 0x5b6a60, 0x8b8d8c, 0x7a5646, 0x54585e].map(c => new THREE.Color(c));

// Real footprints as hipped-roof boxes, merged into one mesh.
function townGeometry() {
  const position = [], normal = [], tint = [], cover = [];
  const p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
  data.buildings.forEach(([x, z, ground, w, d, angle], id) => {
    const y = settle(x, z, ground), c = Math.cos(angle), s = Math.sin(angle);
    const big = w * d > 700, wall = big ? 6 : 2.9 + (id * 7 % 5 === 0 ? 2.5 : 0);
    const at = (u, v, h) => [x + u * c - v * s, y + h, z + u * s + v * c];
    const face = (color, ...points) => {
      for (let t = 2; t < points.length; t++) {
        const [a, b, e] = [points[0], points[t - 1], points[t]];
        n.crossVectors(p.set(b[0]-a[0], b[1]-a[1], b[2]-a[2]), q.set(e[0]-a[0], e[1]-a[1], e[2]-a[2])).normalize();
        for (const point of [a, b, e]) {
          position.push(...point); normal.push(n.x, n.y, n.z); tint.push(color.r, color.g, color.b); cover.push(0, 0, 1);
        }
      }
    };
    const W = WALLS[id * 13 % WALLS.length], R = ROOFS[id * 29 % ROOFS.length];
    const hu = w / 2, hv = d / 2, corners = [[hu, hv], [hu, -hv], [-hu, -hv], [-hu, hv]];
    corners.forEach((k, i) => {
      const m = corners[(i + 1) % 4];
      face(W, at(...k, -2.5), at(...m, -2.5), at(...m, wall), at(...k, wall));
    });
    const e = 0.5, rise = big ? 0.6 : Math.min(2.6, d * 0.2), ridge = Math.max(0, hu - hv);
    const [A, B, C, D] = corners.map(([u, v]) => at(u + Math.sign(u) * e, v + Math.sign(v) * e, wall));
    const E = at(ridge, 0, wall + rise), F = at(-ridge, 0, wall + rise);
    face(R, A, B, E); face(R, B, C, F, E); face(R, C, D, F); face(R, D, A, E, F);
  });
  const geometry = new THREE.BufferGeometry();
  Object.entries({ position, normal, tint, cover }).forEach(([name, a]) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(a, 3)));
  return geometry;
}

// Several leafy masses rather than one ball.
function clumpedCrown() {
  const clumps = [[0, 0.35, 0, 0.62], [0.5, 0.05, 0.15, 0.5], [-0.42, 0.1, 0.35, 0.5], [-0.2, 0, -0.5, 0.52], [0.3, 0.3, -0.38, 0.45], [0.1, -0.3, 0.45, 0.42], [-0.4, -0.25, -0.1, 0.42]];
  return mergeGeometries(clumps.map(([x, y, z, r], k) => {
    const ball = new THREE.IcosahedronGeometry(1, 2), p = ball.attributes.position, v = new THREE.Vector3();
    ball.setAttribute('normal', p.clone());
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const s = r * (1 + 0.13 * Math.sin(8 * v.x + k) * Math.cos(7 * v.z - 3 * v.y) + 0.08 * Math.sin(15 * v.y + 11 * v.x));
      p.setXYZ(i, x + v.x * s, y + v.y * s, z + v.z * s);
    }
    return ball;
  }));
}

function treeMeshes(material) {
  const near = [], far = [];
  for (const t of data.trees) (Math.hypot(t[0], t[1]) < 330 ? near : far).push(t);
  const matrix = new THREE.Matrix4(), color = new THREE.Color(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  return [[near, 2], [far, 0]].map(([list, detail]) => {
    const crown = detail ? clumpedCrown() : new THREE.IcosahedronGeometry(1, 0);
    const pos = crown.attributes.position, v = new THREE.Vector3();
    if (!detail) crown.setAttribute('normal', pos.clone()); // round shading on the distant ones
    crown.setAttribute('tint', new THREE.Float32BufferAttribute(new Float32Array(pos.count * 3), 3));
    crown.setAttribute('cover', new THREE.Float32BufferAttribute(new Float32Array(pos.count * 3), 3));
    const mesh = new THREE.InstancedMesh(crown, material, list.length);
    list.forEach(([x, z, ground, height], i) => {
      const k = (i * 0.618) % 1, spread = height * (0.42 + 0.2 * k);
      matrix.compose(v.set(x, settle(x, z, ground) + height * 0.5, z), turn.setFromAxisAngle(up, i * 2.4), new THREE.Vector3(spread, height * 0.55, spread));
      mesh.setMatrixAt(i, matrix);
      // Mostly eucalypt olive, with some garden greens.
      mesh.setColorAt(i, color.setRGB(0.045 + 0.04 * k, 0.062 + 0.035 * ((i * 0.37) % 1), 0.026 + 0.015 * k));
    });
    return mesh;
  });
}

function riverGeometry() {
  const shapes = data.rivers.map(([shore, ...islands]) => {
    const shape = new THREE.Shape(shore.map(([x, z]) => new THREE.Vector2(x, -z)));
    shape.holes = islands.map(ring => new THREE.Path(ring.map(([x, z]) => new THREE.Vector2(x, -z))));
    return shape;
  });
  const geometry = new THREE.ShapeGeometry(shapes).rotateX(-Math.PI / 2);
  const count = geometry.attributes.position.count, cover = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cover[3 * i + 2] = 3;
    // Follow the curve of the earth, as the baked land does.
    const x = geometry.attributes.position.getX(i), z = geometry.attributes.position.getZ(i);
    geometry.attributes.position.setY(i, data.waterY - (x * x + z * z) / (2 * 6371000) * 0.87);
  }
  geometry.setAttribute('cover', new THREE.BufferAttribute(cover, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  return geometry;
}

// Every other sealed street nearby, drawn onto the land.
const ROAD_SPAN = 2400;
function roadMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const g = canvas.getContext('2d'), scale = 2048 / ROAD_SPAN;
  g.fillRect(0, 0, 2048, 2048);
  g.strokeStyle = '#fff';
  g.lineCap = g.lineJoin = 'round';
  for (const [width, ...p] of data.roads) {
    // Highview Court itself is modelled.
    if (p.some((v, i) => i % 2 === 0 && Math.hypot(v - courtBulb.x, p[i + 1] - courtBulb.z) < 12)) continue;
    g.lineWidth = width * scale;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i] * scale + 1024, p[i + 1] * scale + 1024);
    g.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.flipY = false;
  map.anisotropy = 8;
  return map;
}

export function addLandscape(scene, lighting) {
  const uniforms = {
    sunDir: { value: lighting.sunDir },
    sun: { value: new THREE.Color() },
    sky: { value: new THREE.Color() },
    haze: { value: new THREE.Color() },
    clearDist: { value: 1 },
    waterY: { value: data.waterY },
    shadow: { value: 0 },
    roads: { value: roadMap() },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { ROAD_SPAN: ROAD_SPAN.toFixed(1) }, side: THREE.DoubleSide });
  const group = new THREE.Group();
  group.name = 'Surrounding landscape';
  group.add(new THREE.Mesh(landGeometry(), material), new THREE.Mesh(riverGeometry(), material),
    new THREE.Mesh(townGeometry(), material), ...treeMeshes(material));
  scene.add(group);

  const setMood = (mood) => {
    const m = MOODS[mood] ?? MOODS.midday;
    uniforms.sun.value.setHex(m.sun).multiplyScalar(m.power);
    uniforms.sky.value.setHex(m.sky);
    uniforms.haze.value.setHex(m.haze);
    uniforms.clearDist.value = m.clear;
    uniforms.shadow.value = m.shadow ?? 0;
  };
  setMood('golden');
  lighting.onMoodChange(setMood);
  return group;
}
