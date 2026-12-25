import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { terrainHeight, drivewayProfile, clothesPad } from './terrain.js';
import { siteCorners, neighbourFenceRuns, neighbourDriveways, lotBoundary, insideLot } from './siteLayout.js';
import { buildSpaCourt } from './spaCourt.js';
import { court, tennyson, courtBulb, streetPoint, distanceTo, gradeStreets, smooth } from './streets.js';
import { lawnOutline, boundaryPoint, inPlantingBed, nearGardenPath, frontGarden, inPolygon, SPA_X, SPA_Z, gardenSeat, seatGround } from './gardenLayout.js';

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Round 3 Polish — Site & Dry Tasmanian Native Garden:
 * - ZERO terrain z-fighting: unified 2048x2048 world-space splat map on the terrain itself paints
 *   dry golden pasture, distinct winding golden-ochre crushed-granite paths, circular firepit courtyard,
 *   and rich dark espresso eucalyptus bark mulch beds!
 * - Raised exposed-aggregate driveway, basalt gravel strip, and Highview Court road/kerb/footpath
 * - Soft feathery alpha-tested Pennisetum/Poa grass tufts + lush botanical leaf-sprig trees & shrubs
 * - Clean front frontage (no fence blocking Street Elevation view!)
 */
export function buildSiteAndGarden(textures, lighting) {
  const group = new THREE.Group();
  group.name = 'Site_And_Dry_Tasmanian_Garden';
  const rng = seededRand(2026);
  let terrain, fireBowl, fireLight;
  const oldFirepit = new THREE.Group(); // round paving, chairs and nearby light, hidden when the fire moves (Garden Ideas)
  group.add(oldFirepit);

  const matTerrain = new THREE.MeshStandardMaterial({
    name: 'terrain',
    map: textures.terrainSplat.map,
    bumpMap: textures.terrainSplat.bumpMap,
    bumpScale: 0.05,
    roughness: 0.96,
  });
  // The painted ground map is ~5 cm per pixel. Add real-sized bark chips to the brown mulch areas and
  // fine grain to the lawn, fading out before they get too small to resolve.
  matTerrain.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      vec2 chipHash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.xx + q.yz) * q.zy);
      }
      // Loose chips, each a long sliver lying at its own angle. x: coverage, y: random shade
      vec2 chips(vec2 p) {
        vec2 cell = floor(p), f = fract(p), best = vec2(0.0);
        float top = -1.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(i, j), h = chipHash(cell + g), k = chipHash(cell + g + 71.7);
          vec2 d = g + h - f;
          float a = k.x * 6.2832, c = cos(a), s = sin(a);
          d = abs(vec2(c * d.x + s * d.y, c * d.y - s * d.x));
          float in_ = 1.0 - smoothstep(0.75, 1.0, max(d.x / (0.55 + 0.35 * h.y), d.y / (0.13 + 0.13 * k.y)));
          if (in_ > 0.05 && k.y > top) { top = k.y; best = vec2(in_, h.x); }
        }
        return best;
      }`).replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec2 ground = vMapUv * vec2(100.0, 90.0);
        float px = length(fwidth(ground));
        float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
        float mulch = smoothstep(1.10, 1.35, diffuseColor.r / max(diffuseColor.g, 0.001)) * (1.0 - smoothstep(0.13, 0.20, hi));
        float near = 1.0 - smoothstep(0.012, 0.045, px);
        float grain = mix(1.0, 0.72 + 0.56 * chipHash(floor(ground * vec2(260.0, 130.0))).x, 1.0 - smoothstep(0.003, 0.009, px));
        vec3 lawn = diffuseColor.rgb * grain, bark = diffuseColor.rgb * 1.15;
        if (mulch > 0.01 && near > 0.0) {
          vec2 a = chips(ground * 17.0), b = chips(ground * 29.0 + 5.3), c = chips(ground * 43.0 + 11.9);
          vec3 tone = vec3(0.022, 0.014, 0.009);
          tone = mix(tone, mix(vec3(0.040, 0.025, 0.015), vec3(0.090, 0.055, 0.032), c.y), c.x);
          tone = mix(tone, mix(vec3(0.045, 0.027, 0.016), vec3(0.125, 0.078, 0.045), b.y), b.x);
          tone = mix(tone, mix(vec3(0.055, 0.032, 0.019), vec3(0.165, 0.108, 0.066), a.y * a.y), a.x);
          bark = mix(bark, tone, near);
        }
        diffuseColor.rgb = mix(lawn, bark, mulch);
      }`);
  };

  const matAggregate = new THREE.MeshStandardMaterial({
    map: textures.aggregate.map,
    bumpMap: textures.aggregate.bumpMap,
    bumpScale: 0.04,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  const matBasalt = new THREE.MeshStandardMaterial({
    map: textures.basalt.map,
    bumpMap: textures.basalt.bumpMap,
    bumpScale: 0.05,
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });

  const matConcrete = new THREE.MeshStandardMaterial({
    map: textures.concrete.map,
    bumpMap: textures.concrete.bumpMap,
    bumpScale: 0.018,
    roughness: 0.86,
  });

  const matCrushedGranite = new THREE.MeshStandardMaterial({
    map: textures.crushedGranite.map,
    bumpMap: textures.crushedGranite.bumpMap,
    bumpScale: 0.045,
    roughness: 0.94,
  });

  const matSandstone = new THREE.MeshStandardMaterial({
    name: 'pbr_sandstone',
    map: textures.sandstoneFlagstone.map,
    bumpMap: textures.sandstoneFlagstone.bumpMap,
    bumpScale: 0.048,
    roughness: 0.85,
    metalness: 0.0,
  });

  const matStepRiser = new THREE.MeshStandardMaterial({
    color: 0x524c44,
    roughness: 0.94,
    metalness: 0.0,
  });

  const matCorten = new THREE.MeshStandardMaterial({
    map: textures.corten.map,
    bumpMap: textures.corten.bumpMap,
    bumpScale: 0.02,
    roughness: 0.72,
    metalness: 0.42,
  });

  const matRock = new THREE.MeshStandardMaterial({
    map: textures.rock.map,
    bumpMap: textures.rock.bumpMap,
    bumpScale: 0.06,
    roughness: 0.92,
  });

  const matFence = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.62,
    metalness: 0.35,
  });

  const matTimber = new THREE.MeshStandardMaterial({
    map: textures.timber.map,
    bumpMap: textures.timber.bumpMap,
    bumpScale: 0.02,
    roughness: 0.65,
  });

  const matBollard = new THREE.MeshStandardMaterial({
    color: 0x1b1d21,
    roughness: 0.45,
    metalness: 0.6,
  });

  const matWarmLED = new THREE.MeshStandardMaterial({
    color: 0xffce82,
    emissive: 0xffc58f,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const matAsphalt = new THREE.MeshStandardMaterial({
    color: 0x3b3e42,
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const matFootpath = new THREE.MeshStandardMaterial({
    map: textures.concrete.map,
    bumpMap: textures.concrete.bumpMap,
    bumpScale: 0.015,
    color: 0xc2bdb4,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  // =========================================================
  // 1. UNIFIED SLOPED TERRAIN WITH 2048x2048 DRY TASMANIAN SPLAT MAP (ZERO Z-FIGHTING!)
  //    Grid lines are snapped to the exact subfloor perimeter walls (x=0.11, 13.20, 19.89;
  //    z=-7.95, -6.62, -0.11) and interior subfloor quads are cut out cleanly so ZERO
  //    exterior soil can ever breach through the west, east, or south Besser block walls!
  // =========================================================
  {
    const { X0, XSpan, Z0, ZSpan } = textures.terrainSplat.bounds;
    const segsX = 160;
    const segsZ = 144;
    const cols = segsX + 1;
    const rows = segsZ + 1;

    // Build X and Z grid coordinates, snapping the nearest lines onto the exact perimeter walls
    const xs = Array.from({ length: cols }, (_, ix) => X0 + (ix / segsX) * XSpan);
    const zs = Array.from({ length: rows }, (_, iz) => Z0 + (iz / segsZ) * ZSpan);
    const snapNearest = (arr, target) => {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < arr.length; i++) {
        const d = Math.abs(arr[i] - target);
        if (d < bestD) { bestD = d; best = i; }
      }
      arr[best] = target;
    };
    snapNearest(xs, 0.11);
    snapNearest(xs, 13.20);
    snapNearest(xs, 19.89);
    snapNearest(zs, -7.95);
    snapNearest(zs, -6.62);
    snapNearest(zs, -0.11);
    // Clothesline gravel pad bench edges, so the 0.625m terrain grid stays level under the gravel.
    snapNearest(xs, clothesPad.x0);
    snapNearest(xs, clothesPad.x1);
    snapNearest(zs, clothesPad.z0);
    snapNearest(zs, clothesPad.z1);

    const positions = new Float32Array(cols * rows * 3);
    const uvs = new Float32Array(cols * rows * 2);
    for (let iz = 0; iz < rows; iz++) {
      for (let ix = 0; ix < cols; ix++) {
        const idx = iz * cols + ix;
        const wx = xs[ix];
        const wz = zs[iz];
        positions[idx * 3] = wx;
        positions[idx * 3 + 1] = terrainHeight(wx, wz);
        positions[idx * 3 + 2] = wz;
        uvs[idx * 2] = (wx - X0) / XSpan;
        uvs[idx * 2 + 1] = 1.0 - (wz - Z0) / ZSpan;
      }
    }

    const indices = [];
    for (let iz = 0; iz < segsZ; iz++) {
      const cz = (zs[iz] + zs[iz + 1]) * 0.5;
      for (let ix = 0; ix < segsX; ix++) {
        const cx = (xs[ix] + xs[ix + 1]) * 0.5;
        // Cut out quads strictly inside the subfloor cavity (replaced by clean excavated subfloor earth in subfloor.js)
        const inWestSub = cx > 0.11 && cx < 13.20 && cz > -7.95 && cz < -0.11;
        const inEastSub = cx >= 13.20 && cx < 19.89 && cz > -6.62 && cz < -0.11;
        if (inWestSub || inEastSub) continue;

        const a = iz * cols + ix;
        const b = a + 1;
        const c = (iz + 1) * cols + ix;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    terrain = new THREE.Mesh(geo, matTerrain);
    terrain.receiveShadow = true;
    group.add(terrain);
  }

  function addConformingStrip(centerPts, halfWidthFn, mat, lift = 0.12, uvScale = 0.35, ground = terrainHeight) {
    const segs = centerPts.length;
    const positions = [], uvs = [], indices = [];
    const cols = 6;
    for (let i = 0; i < segs; i++) {
      const p = centerPts[i];
      const prev = centerPts[Math.max(0, i - 1)];
      const next = centerPts[Math.min(segs - 1, i + 1)];
      const tx = next[0] - prev[0], tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len, nz = tx / len;
      const hw = typeof halfWidthFn === 'function' ? halfWidthFn(p[0], p[1], i) : halfWidthFn;
      for (let c = 0; c <= cols; c++) {
        const f = (c / cols) * 2 - 1;
        const wx = p[0] + nx * hw * f;
        const wz = p[1] + nz * hw * f;
        const wy = ground(wx, wz) + lift;
        positions.push(wx, wy, wz);
        uvs.push(wx * uvScale, wz * uvScale);
      }
    }
    const row = cols + 1;
    const vA = new THREE.Vector3(positions[0], positions[1], positions[2]);
    const vB = new THREE.Vector3(positions[3], positions[4], positions[5]);
    const vD = new THREE.Vector3(positions[row * 3], positions[row * 3 + 1], positions[row * 3 + 2]);
    const flip = new THREE.Vector3().subVectors(vB, vA).cross(new THREE.Vector3().subVectors(vD, vA)).y < 0;
    for (let i = 0; i < segs - 1; i++) {
      for (let c = 0; c < cols; c++) {
        const a = i * row + c, b = a + 1, d = (i + 1) * row + c, e = d + 1;
        if (flip) indices.push(a, d, b, b, d, e);
        else indices.push(a, b, d, b, e, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function addCortenEdging(pts2D, proud = 0.06, bury = 0.34, thickness = 0.022) {
    const positions = [], uvs = [], indices = [];
    for (let i = 0; i < pts2D.length; i++) {
      const p = pts2D[i];
      const prev = pts2D[Math.max(0, i - 1)];
      const next = pts2D[Math.min(pts2D.length - 1, i + 1)];
      const tx = next[0] - prev[0], tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      const nx = (-tz / len) * (thickness / 2), nz = (tx / len) * (thickness / 2);
      const gy = terrainHeight(p[0], p[1]) + 0.12;
      const yBot = gy - bury, yTop = gy + proud;
      positions.push(
        p[0] - nx, yBot, p[1] - nz,
        p[0] + nx, yBot, p[1] + nz,
        p[0] + nx, yTop, p[1] + nz,
        p[0] - nx, yTop, p[1] - nz
      );
      uvs.push(i * 0.25, 0, i * 0.25, 0, i * 0.25, 1, i * 0.25, 1);
    }
    for (let i = 0; i < pts2D.length - 1; i++) {
      const a = i * 4, b = (i + 1) * 4;
      indices.push(
        a + 0, b + 0, b + 3, a + 0, b + 3, a + 3,
        a + 1, a + 2, b + 2, a + 1, b + 2, b + 1,
        a + 3, b + 3, b + 2, a + 3, b + 2, a + 2
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, matCorten);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // 2. Exposed-Aggregate Driveway + Corten Borders + Highview Court Cul-de-Sac & Adjoining Access
  {
    const drivewayStart = 6.5, drivewayEnd = 29.3;
    const crossoverX = (siteCorners.crossoverWest[0] + siteCorners.crossoverEast[0]) / 2;
    // Preserve the house-side curve, with exact joins for the straight road approach.
    const drivewayXs = [drivewayStart, 11.0, 20.0, crossoverX, drivewayEnd];
    for (let x = drivewayStart + 0.55; x < drivewayEnd; x += 0.55) drivewayXs.push(x);
    drivewayXs.sort((a, b) => a - b);
    const drvCenter = drivewayXs.map(x => [x, drivewayProfile(x).centerZ]);
    const drvHalfW = (x) => drivewayProfile(x).halfW;
    addConformingStrip(drvCenter, drvHalfW, matAggregate, 0.12, 0.42);

    // Derive Corten steel edging from the same tangent-normal offsets as the concrete
    // so the metal strip hugs the curved concrete driveway edge with zero gap or drift!
    const leftEdgePts = [], rightEdgePts = [];
    for (let i = 0; i < drvCenter.length; i++) {
      const p = drvCenter[i];
      const prev = drvCenter[Math.max(0, i - 1)];
      const next = drvCenter[Math.min(drvCenter.length - 1, i + 1)];
      const tx = next[0] - prev[0], tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len, nz = tx / len;
      const hw = drvHalfW(p[0]);
      // Edge A (f = +1 -> larger Z, house/left side) & Edge B (f = -1 -> smaller Z, fence/right side)
      const pA = [p[0] + nx * hw, p[1] + nz * hw];
      const pB = [p[0] - nx * hw, p[1] - nz * hw];
      const houseEdge = pA[1] > pB[1] ? pA : pB;
      const fenceEdge = pA[1] > pB[1] ? pB : pA;
      // Start house-side edging at x=15.5 (clear of the open front entry walkway!)
      if (p[0] >= 15.5 && p[0] <= 24.0) leftEdgePts.push(houseEdge);
      if (p[0] >= 11.0 && p[0] <= 24.0) rightEdgePts.push(fenceEdge);
    }
    addCortenEdging(leftEdgePts, 0.045, 0.36);
    addCortenEdging(rightEdgePts, 0.045, 0.36);

    // Saw-cut concrete control joints every ~3.4m across the exposed-aggregate driveway
    const matControlJoint = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.96, metalness: 0.0 });
    for (let xj = 9.2; xj <= 27.5; xj += 3.4) {
      const prof = drivewayProfile(xj);
      const profNext = drivewayProfile(xj + 0.25);
      const tx = 0.25, tz = profNext.centerZ - prof.centerZ;
      const tLen = Math.hypot(tx, tz) || 1;
      const nx = -tz / tLen, nz = tx / tLen;
      const hw = prof.halfW - 0.06;
      const pL = [xj + nx * hw, prof.centerZ + nz * hw];
      const pR = [xj - nx * hw, prof.centerZ - nz * hw];
      const yL = terrainHeight(pL[0], pL[1]) + 0.123;
      const yR = terrainHeight(pR[0], pR[1]) + 0.123;
      const v0 = new THREE.Vector3(pL[0], yL, pL[1]);
      const v1 = new THREE.Vector3(pR[0], yR, pR[1]);
      const dir = new THREE.Vector3().subVectors(v1, v0);
      const jLen = dir.length();
      const joint = new THREE.Mesh(new THREE.BoxGeometry(jLen, 0.008, 0.016), matControlJoint);
      joint.position.copy(v0).addScaledVector(dir, 0.5);
      joint.rotation.y = -Math.atan2(dir.z, dir.x);
      joint.rotation.z = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
      joint.receiveShadow = true;
      group.add(joint);
    }

    // Highview Court: circular turning bowl outside the existing crossover (PD26221-01), climbing
    // north-east to its real junction with Tennyson Drive.
    const R = courtBulb.radius;
    const W = court.half;
    const rF = 5.0;       // tangent fillet radius from bulb to stem
    const tF = W + rF;
    const sF = Math.sqrt((R + rF) * (R + rF) - tF * tF);
    const sTan = (sF * R) / (R + rF);
    const rJ = 6.0;       // kerb return radius at Tennyson Drive
    const stemLen = court.length - tennyson.half;
    const toWorld = (s, t) => streetPoint(court, s, t);
    // Past the detailed site terrain the streets carry their own levels.
    const onSite = (x, z) => x < 58 && z > -42;
    const streetY = (x, z) => (onSite(x, z) ? terrainHeight(x, z) : gradeStreets(x, z, 0))
      + 0.07 * smooth(9, 15, Math.hypot(x - courtBulb.x, z - courtBulb.z)); // clear the coarse terrain mesh on the climb

    const culHalfWidth = (s) => {
      if (s <= -R) return 0.0;
      if (s <= sTan) return Math.sqrt(Math.max(0, R * R - s * s));
      if (s <= sF) return tF - Math.sqrt(Math.max(0, rF * rF - (s - sF) * (s - sF)));
      const flare = Math.min(rJ, s - (stemLen - rJ));
      return flare > 0 ? W + rJ - Math.sqrt(rJ * rJ - flare * flare) : W;
    };

    // Sample s densely around the curved cul-de-sac head (-R..sF) and evenly along the stem (sF..stemLen)
    const sSamples = [];
    const headSteps = 26;
    for (let i = 0; i <= headSteps; i++) {
      // Cosine spacing near s = -R for a crisp round bulb end
      const a = (i / headSteps) * Math.PI * 0.5;
      sSamples.push(-R * Math.cos(a));
    }
    const transSteps = 18;
    for (let i = 1; i <= transSteps; i++) {
      sSamples.push((i / transSteps) * sF);
    }
    for (let s = sF + 1; s < stemLen; s += s > stemLen - rJ - 1 ? 0.3 : 1) {
      sSamples.push(s);
    }
    sSamples.push(stemLen, stemLen + 1.5); // tuck under Tennyson Drive

    // Build single terrain-conforming asphalt mesh for the entire cul-de-sac + stem
    {
      const cols = 14;
      const positions = [], uvs = [], indices = [];
      for (let i = 0; i < sSamples.length; i++) {
        const s = sSamples[i];
        const hw = culHalfWidth(s);
        for (let c = 0; c <= cols; c++) {
          const f = (c / cols) * 2 - 1;
          const [wx, wz] = toWorld(s, hw * f);
          const wy = streetY(wx, wz) + 0.09;
          positions.push(wx, wy, wz);
          uvs.push(wx * 0.14, wz * 0.14);
        }
      }
      const row = cols + 1;
      const vA = new THREE.Vector3(positions[row * 3], positions[row * 3 + 1], positions[row * 3 + 2]);
      const vB = new THREE.Vector3(positions[row * 3 + 3], positions[row * 3 + 4], positions[row * 3 + 5]);
      const vD = new THREE.Vector3(positions[row * 6], positions[row * 6 + 1], positions[row * 6 + 2]);
      const flip = new THREE.Vector3().subVectors(vB, vA).cross(new THREE.Vector3().subVectors(vD, vA)).y < 0;
      for (let i = 0; i < sSamples.length - 1; i++) {
        for (let c = 0; c < cols; c++) {
          const a = i * row + c, b = a + 1, d = (i + 1) * row + c, e = d + 1;
          if (flip) indices.push(a, d, b, b, d, e);
          else indices.push(a, b, d, b, e, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, matAsphalt);
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    // Continuous concrete kerb & gutter wrapping the stem and cul-de-sac turning bulb
    {
      const clear = ([x, z]) => distanceTo(tennyson, x, z) > tennyson.half + 0.1;
      const kerbLoop = [];
      for (let i = sSamples.length - 1; i >= 1; i--) {
        const s = sSamples[i];
        kerbLoop.push(toWorld(s, -(culHalfWidth(s) + 0.22)));
      }
      kerbLoop.push(toWorld(-(R + 0.22), 0));
      for (let i = 1; i < sSamples.length; i++) {
        const s = sSamples[i];
        kerbLoop.push(toWorld(s, culHalfWidth(s) + 0.22));
      }
      addConformingStrip(kerbLoop.filter(clear), 0.24, matFootpath, 0.115, 0.45, streetY);
    }

    // Tennyson Drive, kerbed both sides and open at the court.
    {
      const line = (t) => tennyson.route.map(p => streetPoint(tennyson, p[2], t));
      addConformingStrip(line(0), tennyson.half, matAsphalt, 0.095, 0.14, streetY).name = 'Tennyson_Drive';
      const mouth = toWorld(stemLen, 0);
      const toBulb = t => { const [x, z] = streetPoint(tennyson, tennyson.length / 2, t); return Math.hypot(x - courtBulb.x, z - courtBulb.z); };
      const courtSide = toBulb(5) < toBulb(-5) ? 1 : -1;
      for (const side of [-1, 1]) {
        let run = [];
        const flush = () => { if (run.length > 1) addConformingStrip(run, 0.24, matFootpath, 0.115, 0.45, streetY); run = []; };
        for (const p of line(side * (tennyson.half + 0.22))) {
          if (side === courtSide && Math.hypot(p[0] - mouth[0], p[1] - mouth[1]) < W + rJ - 1) flush();
          else run.push(p);
        }
        flush();
      }
    }

    // Datum Drain Pit (RL 87.47) in the kerb/verge right beside the existing crossover (PD26221-01)
    {
      const dpx = 28.9, dpz = -11.55;
      const dpy = terrainHeight(dpx, dpz) + 0.11;
      const pitFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.62), matConcrete);
      pitFrame.position.set(dpx, dpy, dpz);
      pitFrame.receiveShadow = true;
      group.add(pitFrame);
      const pitGrate = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.09, 0.46),
        new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.65, metalness: 0.55 })
      );
      pitGrate.position.set(dpx, dpy + 0.005, dpz);
      group.add(pitGrate);
    }

    for (const [side, route] of Object.entries(neighbourDriveways)) {
      const curve = new THREE.SplineCurve(route.map(([x, z]) => new THREE.Vector2(x, z)));
      const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.4));
      const driveway = addConformingStrip(
        points.map(p => [p.x, p.y]), 1.65, matAggregate, 0.135, 0.42
      );
      driveway.name = `Neighbour_Driveway_${side}`;
    }
  }

  // 3. Crazy-Paved Warm Sandstone Flagstone Landing & Staggered Steps (matching reference photo!)
  //    Samples all 4 corners + center of terrain underneath every slab so earth NEVER pokes above!
  {
    const maxTerrainUnder = (cx, cz, w, d) => {
      const hw = w * 0.5, hd = d * 0.5;
      return Math.max(
        terrainHeight(cx, cz),
        terrainHeight(cx - hw, cz - hd),
        terrainHeight(cx + hw, cz - hd),
        terrainHeight(cx - hw, cz + hd),
        terrainHeight(cx + hw, cz + hd)
      );
    };
    const minTerrainUnder = (cx, cz, w, d) => {
      const hw = w * 0.5, hd = d * 0.5;
      return Math.min(
        terrainHeight(cx, cz),
        terrainHeight(cx - hw, cz - hd),
        terrainHeight(cx + hw, cz - hd),
        terrainHeight(cx - hw, cz + hd),
        terrainHeight(cx + hw, cz + hd)
      );
    };

    // Entry crazy-pave sandstone landing pad connecting flush off the concrete driveway at the NE corner
    const landX = 21.75, landZ = -7.25, landW = 2.35, landD = 1.75;
    const landTopY = maxTerrainUnder(landX, landZ, landW, landD) + 0.08;
    const landBotY = minTerrainUnder(landX, landZ, landW, landD) - 0.35;
    const landH = landTopY - landBotY;
    const landSlab = new THREE.Mesh(new RoundedBoxGeometry(landW, landH, landD, 2, 0.018), matSandstone);
    landSlab.position.set(landX, landTopY - landH / 2, landZ);
    landSlab.castShadow = true;
    landSlab.receiveShadow = true;
    group.add(landSlab);

    // 6 wide, organically staggered warm sandstone flagstone steps stepping down along the front/north wall
    // Placed at xMid ≈ 21.75 (inner edge x ≈ 20.84) leaving a ~84cm planted strip between house skirt & steps!
    const stepCount = 6;
    const stepD = 1.24;
    const zStart = -6.32;
    let prevTopY = landTopY;

    for (let i = 0; i < stepCount; i++) {
      const zMid = zStart + i * stepD + stepD * 0.5;
      const xOffset = (i % 2 === 0 ? 0.08 : -0.06) + Math.sin(i * 0.7) * 0.10;
      const xMid = 21.75 + xOffset;
      const stepW = 1.82 + (i % 3 === 1 ? 0.14 : 0.0);
      const maxG = maxTerrainUnder(xMid, zMid, stepW, stepD);
      const minG = minTerrainUnder(xMid, zMid, stepW, stepD);
      // Guarantee every step sits proudly above the highest terrain corner underneath it (zero earth poke-through!)
      const topY = Math.max(maxG + 0.09, prevTopY - 0.22);
      prevTopY = topY;
      const slabT = 0.10;
      const riserH = Math.max(0.28, topY - slabT - (minG - 0.35));

      // Recessed dark-stone riser plinth underneath so each sandstone slab casts a crisp shadow lip
      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(stepW - 0.08, riserH, stepD - 0.08),
        matStepRiser
      );
      riser.position.set(xMid, topY - slabT - riserH / 2 + 0.015, zMid);
      riser.castShadow = true;
      riser.receiveShadow = true;
      group.add(riser);

      // Thick chamfered crazy-paved sandstone tread slab
      const tread = new THREE.Mesh(
        new RoundedBoxGeometry(stepW, slabT, stepD + 0.04, 2, 0.016),
        matSandstone
      );
      tread.position.set(xMid, topY - slabT / 2, zMid);
      tread.castShadow = true;
      tread.receiveShadow = true;
      group.add(tread);
    }

    // 4. Continuous Crazy-Paved Stone Pathway wrapping from the bottom of the front steps,
    //    around the NE deck corner (strictly inside the eastern fence!), into a circular crazy-paved
    //    firepit courtyard & right up to the foot of the deck stairs!
    {
      const pathCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(21.60, 0, 1.35),
        new THREE.Vector3(20.85, 0, 2.55),
        new THREE.Vector3(19.35, 0, 3.55),
        new THREE.Vector3(17.30, 0, 4.10),
        new THREE.Vector3(14.90, 0, 4.30),
        new THREE.Vector3(12.60, 0, 4.35),
        new THREE.Vector3(11.35, 0, 3.25),
        new THREE.Vector3(11.15, 0, 1.75),
      ]);
      const pts = pathCurve.getSpacedPoints(38).map((p) => [p.x, p.z]);
      const pathHalfW = (x) => {
        const swellRear = Math.exp(-Math.pow((x - 14.5) / 2.6, 2)) * 0.25;
        return 0.78 + swellRear;
      };
      const stonePath = addConformingStrip(pts, pathHalfW, matSandstone, 0.075, 0.48);
      stonePath.name = 'Crazy_Paved_Stone_Pathway';

      // Flat, ground-hugging crazy-paved Firepit Courtyard (cx = 12.2, cz = 4.55, radius = 2.05m)
      // Conforms directly to the natural terrain slope so it sits flush with the lawn & pathway.
      const fpX = 12.20, fpZ = 4.55, fpR = 2.05;
      const fpLift = 0.078;
      {
        const rings = 8, segs = 36;
        const positions = [];
        const uvs = [];
        const indices = [];

        // Center vertex
        positions.push(fpX, terrainHeight(fpX, fpZ) + fpLift, fpZ);
        uvs.push(fpX * 0.45, fpZ * 0.45);

        // Concentric top rings
        for (let r = 1; r <= rings; r++) {
          const rad = (r / rings) * fpR;
          for (let s = 0; s < segs; s++) {
            const ang = (s / segs) * Math.PI * 2;
            const wx = fpX + Math.cos(ang) * rad;
            const wz = fpZ + Math.sin(ang) * rad;
            const wy = terrainHeight(wx, wz) + fpLift;
            positions.push(wx, wy, wz);
            uvs.push(wx * 0.45, wz * 0.45);
          }
        }

        // Buried outer skirt ring (4 cm wider, tucked into turf so edges stay flush with zero gap)
        for (let s = 0; s < segs; s++) {
          const ang = (s / segs) * Math.PI * 2;
          const wx = fpX + Math.cos(ang) * (fpR + 0.04);
          const wz = fpZ + Math.sin(ang) * (fpR + 0.04);
          const wy = terrainHeight(wx, wz) - 0.06;
          positions.push(wx, wy, wz);
          uvs.push(wx * 0.45, wz * 0.45);
        }

        // Center fan (CCW looking from +Y -> upward normals)
        for (let s = 0; s < segs; s++) {
          const next = (s + 1) % segs;
          indices.push(0, 1 + next, 1 + s);
        }
        // Top quads + outer skirt ring
        for (let r = 1; r <= rings; r++) {
          const innerStart = 1 + (r - 1) * segs;
          const outerStart = 1 + r * segs;
          for (let s = 0; s < segs; s++) {
            const next = (s + 1) % segs;
            const a = innerStart + s;
            const b = innerStart + next;
            const c = outerStart + s;
            const d = outerStart + next;
            indices.push(a, b, d, a, d, c);
          }
        }

        const fpGeo = new THREE.BufferGeometry();
        fpGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        fpGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        fpGeo.setIndex(indices);
        fpGeo.computeVertexNormals();
        const fpPad = new THREE.Mesh(fpGeo, matSandstone);
        fpPad.name = 'Firepit_Stone_Courtyard';
        fpPad.receiveShadow = true;
        oldFirepit.add(fpPad);
      }

      const fpCenterY = terrainHeight(fpX, fpZ) + fpLift;

      // Rusted Corten Steel Firepit Bowl + Glowing Embers
      const fpGroup = new THREE.Group();
      fpGroup.name = 'Outdoor_Corten_Firepit';
      fpGroup.position.set(fpX, fpCenterY, fpZ);
      const fpBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 0.14, 18), matCorten);
      fpBase.position.y = 0.07;
      fpBase.castShadow = true;
      fpGroup.add(fpBase);
      const fpBowl = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 24, 14, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
        matCorten
      );
      fpBowl.position.y = 0.46;
      fpBowl.castShadow = true;
      fpBowl.receiveShadow = true;
      fpGroup.add(fpBowl);
      const matEmbers = new THREE.MeshStandardMaterial({
        color: 0xff6a1a, emissive: 0xff5208, emissiveIntensity: 2.6, roughness: 0.7,
      });
      const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.06, 16), matEmbers);
      embers.position.y = 0.34;
      fpGroup.add(embers);
      // Charred firewood logs crisscrossed over embers
      const matLog = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.95 });
      for (const ang of [0.35, 1.45, 2.55]) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.44, 8), matLog);
        log.position.set(Math.cos(ang) * 0.04, 0.39, Math.sin(ang) * 0.04);
        log.rotation.set(Math.PI / 2 - 0.18, ang, 0.12);
        fpGroup.add(log);
      }
      group.add(fpGroup);
      fireBowl = fpGroup;
      if (lighting) fireLight = lighting.addWarmLight([fpX, fpCenterY + 0.55, fpZ], 2.2, 5.5, 0xff7b28);

      // 4 Weathered Timber Outdoor Adirondack Lounge Chairs seated flush on the sloped stone patio
      const matChairWood = new THREE.MeshStandardMaterial({ color: 0x7b6a58, roughness: 0.88, metalness: 0.0 });
      const addAdirondackChair = (ang, dist) => {
        const cx = fpX + Math.cos(ang) * dist;
        const cz = fpZ + Math.sin(ang) * dist;
        const cy = terrainHeight(cx, cz) + fpLift - 0.01;
        const cg = new THREE.Group();
        cg.position.set(cx, cy, cz);
        cg.rotation.y = -ang - Math.PI / 2; // face inward toward the firepit

        // Slanted seat + legs
        const seat = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.045, 0.54, 2, 0.008), matChairWood);
        seat.position.set(0, 0.34, 0.02);
        seat.rotation.x = -0.18;
        seat.castShadow = true;
        seat.receiveShadow = true;
        cg.add(seat);

        // Reclined slatted Adirondack backrest
        for (let b = -2; b <= 2; b++) {
          const h = 0.72 - Math.abs(b) * 0.035;
          const slat = new THREE.Mesh(new RoundedBoxGeometry(0.095, h, 0.026, 2, 0.005), matChairWood);
          slat.position.set(b * 0.108, 0.58, -0.24);
          slat.rotation.x = -0.34;
          slat.castShadow = true;
          slat.receiveShadow = true;
          cg.add(slat);
        }
        // Wide armrests & front/rear legs
        for (const sx of [-0.31, 0.31]) {
          const arm = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.032, 0.66, 2, 0.006), matChairWood);
          arm.position.set(sx, 0.54, 0.02);
          arm.castShadow = true;
          cg.add(arm);
          const fLeg = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.52, 0.055, 2, 0.005), matChairWood);
          fLeg.position.set(sx, 0.26, 0.24);
          fLeg.castShadow = true;
          cg.add(fLeg);
          const rLeg = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.32, 0.055, 2, 0.005), matChairWood);
          rLeg.position.set(sx, 0.16, -0.24);
          rLeg.rotation.x = 0.22;
          rLeg.castShadow = true;
          cg.add(rLeg);
        }
        oldFirepit.add(cg);
      };
      for (const [ang, dist] of [
        [0.45, 1.46],
        [1.82, 1.48],
        [3.08, 1.45],
        [4.55, 1.46],
      ]) {
        addAdirondackChair(ang, dist);
      }
    }
  }

  // 4b. Lawn & Front-Garden Corten Edging
  {

    // Rear/side lawn edges follow the same inset fence lines as the grass map.
    // The road-facing crossover edges remain open for access.
    const lawnEdge = [lawnOutline[4], lawnOutline[5], lawnOutline[0]];
    let edgingRun = [];
    const finishEdging = () => {
      if (edgingRun.length > 1) addCortenEdging(edgingRun, 0.04, 0.28, 0.018);
      edgingRun = [];
    };
    for (let i = 1; i < lawnEdge.length; i++) {
      const a = lawnEdge[i - 1], b = lawnEdge[i];
      const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.20);
      for (let j = 0; j <= count; j++) {
        const t = j / count, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        if (nearGardenPath(x, z, 1.15)) finishEdging();
        else edgingRun.push([x, z]);
      }
    }
    finishEdging();
    // Short, quiet sections of edging mark the curved front-garden/lawn join.
    // Omit fence-side stretches and the gravel crossings.
    let curvedRun = [];
    const finishCurve = () => {
      if (curvedRun.length > 1) addCortenEdging(curvedRun, 0.025, 0.22, 0.014);
      curvedRun = [];
    };
    for (const [x,z] of frontGarden) {
      if (x > 13 && x < 21.5 && z > 3.1 && insideLot(x,z,1.5) && !nearGardenPath(x,z,1.3)) curvedRun.push([x,z]);
      else finishCurve();
    }
    finishCurve();

    // (Above-ground spa, its gravel courtyard, flagstone path and bollards removed by owner.)
    // (Spa-courtyard flagstone path and its two bollards removed with the courtyard.)

    // (L-shaped spotted-gum bench removed: the spa now anchors the nook.)
  }

  // 5. Angular Faceted Tasmanian Dolerite Boulders (strictly inside lot boundary fence!)
  function addBoulder(x, z, sx, sy, sz, seed) {
    if (!insideLot(x, z, 0.72)) return;
    const r = seededRand(seed);
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const pos = geo.attributes.position;
    const planes = [];
    for (let i = 0; i < 11; i++) {
      planes.push({
        n: new THREE.Vector3(r() * 2 - 1, r() * 1.5 - 0.5, r() * 2 - 1).normalize(),
        d: 0.56 + r() * 0.30,
      });
    }
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      for (const pl of planes) {
        const dot = v.dot(pl.n);
        if (dot > pl.d) v.addScaledVector(pl.n, -(dot - pl.d) * 0.82);
      }
      v.set(v.x * sx, v.y * sy, v.z * sz);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, matRock);
    m.position.set(x, terrainHeight(x, z) + sy * 0.28, z);
    m.rotation.y = r() * Math.PI * 2;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  for (const b of [
    // Deck & path edge dolerite boulders
    [13.6, 2.35, 0.58, 0.38, 0.46, 11],
    [14.9, 2.55, 0.48, 0.32, 0.40, 12],
    [17.1, 2.65, 0.54, 0.35, 0.44, 13],
    [19.2, 2.55, 0.46, 0.30, 0.38, 14],
    // Rustic dry-stone Tasmanian dolerite boulder retaining line along eastern slope (hero-v1.webp)
    [22.4, -4.6, 0.64, 0.40, 0.50, 31],
    [22.7, -3.5, 0.58, 0.36, 0.46, 32],
    // 35/36 step out around the downhill edge of the clothesline gravel pad.
    [25.20, -2.45, 0.62, 0.38, 0.48, 35],
    [25.15, -1.05, 0.56, 0.36, 0.44, 36],
    [22.4, 0.3, 0.60, 0.38, 0.48, 37],
    [21.6, 1.4, 0.54, 0.34, 0.44, 38],
    [20.2, 4.6, 0.52, 0.32, 0.42, 39],
    [18.1, 5.4, 0.56, 0.34, 0.44, 40],
    [15.8, 5.9, 0.54, 0.34, 0.42, 41],
    // Firepit nook framing boulders (tucked right around the cosy seating pocket)
    // (boulder 21 at 9.6, 4.1 removed: it sat in the way of the spa steps)
    // (Courtyard boulders 22–25 removed with the courtyard.)
    [25.6, -11.5, 0.72, 0.46, 0.54, 33],
  ]) addBoulder(...b);

  // Asymmetric dolerite groups sit partly buried among the front planting.
  for (const [x,z,size,seed] of [
    [26.4,-2.4,0.85,91],[27.0,-2.0,0.46,92],[25.9,-2.0,0.32,93],
    [23.6,0.2,0.72,94],[23.9,0.5,0.38,95],
    [17.2,6.4,0.78,96],[16.6,6.8,0.40,97],[17.5,6.9,0.29,98],
    [15.2,8.0,0.62,99],[15.7,8.3,0.31,100],
  ]) {
    if (insideLot(x,z,size) && !nearGardenPath(x,z,size+0.25))
      addBoulder(x,z,size,size*0.58,size*0.78,seed);
  }

  // 6. Soft Feathery Alpha-Tested Grass Tufts + Dense Botanical Shrubs & Trees!
  function createCrossedTuftGeo(width = 0.95, height = 0.85, planes = 4) {
    const pos = [], norm = [], uv = [];
    for (let i = 0; i < planes; i++) {
      const ang = (i / planes) * Math.PI;
      const sx = Math.cos(ang) * width * 0.5;
      const sz = Math.sin(ang) * width * 0.5;
      const p0 = new THREE.Vector3(-sx, 0, -sz);
      const p1 = new THREE.Vector3(sx, 0, sz);
      const p2 = new THREE.Vector3(sx, height, sz);
      const p3 = new THREE.Vector3(-sx, height, -sz);
      const vs = [p0, p1, p2, p0, p2, p3];
      const uvs = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
      for (let k = 0; k < 6; k++) {
        pos.push(vs[k].x, vs[k].y, vs[k].z);
        norm.push(0, 1, 0);
        uv.push(uvs[k][0], uvs[k][1]);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return geo;
  }

  function createGrassClumpGeo(bladeCount, height, radius) {
    const bPos = [], bNorm = [];
    for (let i = 0; i < bladeCount; i++) {
      const ang = (i / bladeCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const hB = height * (0.62 + rng() * 0.48);
      const rB = radius * (0.62 + rng() * 0.52);
      const dx = Math.cos(ang), dz = Math.sin(ang);
      const pts = [], ws = [];
      for (let s = 0; s <= 4; s++) {
        const t = s / 4;
        pts.push(new THREE.Vector3(dx * rB * Math.pow(t, 1.35), hB * Math.sin(t * Math.PI * 0.68), dz * rB * Math.pow(t, 1.35)));
        ws.push(0.015 * (1 - t * 0.9));
      }
      for (let s = 0; s < pts.length - 1; s++) {
        const p0 = pts[s], p1 = pts[s + 1];
        const dir = new THREE.Vector3().subVectors(p1, p0).normalize();
        const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
        if (side.lengthSq() < 0.001) side.set(1, 0, 0);
        const a = p0.clone().addScaledVector(side, -ws[s]);
        const b = p0.clone().addScaledVector(side, ws[s]);
        const c = p1.clone().addScaledVector(side, ws[s + 1]);
        const d = p1.clone().addScaledVector(side, -ws[s + 1]);
        const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
        for (const v of [a, b, c, a, c, d]) {
          bPos.push(v.x, v.y, v.z);
          bNorm.push(n.x, n.y, n.z);
        }
      }
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    bGeo.setAttribute('normal', new THREE.Float32BufferAttribute(bNorm, 3));
    return bGeo;
  }

  function createSprigShrubGeo(radius = 0.56, height = 0.44, cardCount = 18) {
    const pos = [], norm = [], uv = [];
    for (let i = 0; i < cardCount; i++) {
      const ang = (i / cardCount) * Math.PI * 2 + (rng() - 0.5) * 0.4;
      const rOff = radius * (0.08 + rng() * 0.42);
      const cx = Math.cos(ang) * rOff, cz = Math.sin(ang) * rOff;
      const w = radius * (0.65 + rng() * 0.45), h = height * (0.75 + rng() * 0.45);
      const yaw = rng() * Math.PI, tilt = (rng() - 0.5) * 0.55;
      const sx = Math.cos(yaw) * w * 0.5, sz = Math.sin(yaw) * w * 0.5;
      const tx = -Math.sin(yaw) * Math.sin(tilt) * h, tz = Math.cos(yaw) * Math.sin(tilt) * h, ty = Math.cos(tilt) * h;
      const p0 = new THREE.Vector3(cx - sx, 0.01, cz - sz);
      const p1 = new THREE.Vector3(cx + sx, 0.01, cz + sz);
      const p2 = new THREE.Vector3(cx + sx + tx, 0.01 + ty, cz + sz + tz);
      const p3 = new THREE.Vector3(cx - sx + tx, 0.01 + ty, cz - sz + tz);
      const vs = [p0, p1, p2, p0, p2, p3];
      const uvs = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
      for (let k = 0; k < 6; k++) {
        pos.push(vs[k].x, vs[k].y, vs[k].z);
        norm.push(0, 1, 0);
        uv.push(uvs[k][0], uvs[k][1]);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return geo;
  }

  const makeSprigMat = (tex) =>
    new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.30, roughness: 0.78, side: THREE.DoubleSide });

  const matFeatheryGrass = makeSprigMat(textures.featheryGrass);
  const matPoaBlue = new THREE.MeshStandardMaterial({ color: 0x768c82, roughness: 0.74, side: THREE.DoubleSide });
  const matThemedaBronze = new THREE.MeshStandardMaterial({ color: 0x8a7248, roughness: 0.78, side: THREE.DoubleSide });
  const matCushionSilver = makeSprigMat(textures.silverShrubSprig);
  const matNativeSage = makeSprigMat(textures.sageShrubSprig);
  const matDarkRosemary = makeSprigMat(textures.darkShrubSprig);
  const matGoldFlower = makeSprigMat(textures.goldFlowerSprig);
  const matPurpleFlower = makeSprigMat(textures.purpleFlowerSprig);
  const matOrangeFlower = makeSprigMat(textures.orangeFlowerSprig);
  const matLomandra = new THREE.MeshStandardMaterial({ color: 0x355e31, roughness: 0.74, side: THREE.DoubleSide });
  const matEucLeaf = makeSprigMat(textures.eucSprig);

  const featheryProto = createCrossedTuftGeo(1.05, 0.92, 4);
  const fescueProto = createGrassClumpGeo(64, 0.38, 0.36);
  const bronzeProto = createGrassClumpGeo(54, 0.52, 0.44);
  const shrubProto = createSprigShrubGeo(0.58, 0.46, 18);

  function scatterInstanced(geo, mat, placements, castShadow = true) {
    // Keep all plants strictly off the concrete driveway apron AND inside our 26.29m eastern boundary fence
    // (never spilling onto the adjoining lot's internal access driveway!)
    const valid = placements.filter(([x, z]) => {
      // Keep the western bin bay, aisle and connection free of planting.
      if (x >= 1.90 && x <= 4.55 && z >= -17.15 && z <= -14.10) return false;
      // Keep the frontage letterbox pier base clear.
      if (Math.hypot(x - 27.04, z + 7.70) < 0.55) return false;
      if (x >= 6.4 && x <= 29.3) {
        const p = drivewayProfile(x);
        if (z <= p.leftZ + 0.15 && z >= p.rightZ - 0.25) return false;
      }
      if (!inPlantingBed(x, z)) return false;
      return true;
    });
    const im = new THREE.InstancedMesh(geo, mat, valid.length);
    im.castShadow = castShadow;
    im.receiveShadow = true;
    const dummy = new THREE.Object3D();
    valid.forEach(([x, z, s], idx) => {
      dummy.position.set(x, terrainHeight(x, z) - 0.01, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(s, s * (0.85 + rng() * 0.3), s);
      dummy.updateMatrix();
      im.setMatrixAt(idx, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  }

  scatterInstanced(featheryProto, matFeatheryGrass, [
    [22.6, -5.2, 1.05], [22.8, -2.6, 1.15], [22.5, -0.2, 1.0], [23.4, -4.0, 0.95], [23.6, -1.2, 0.95],
    [16.2, 2.7, 1.0], [18.0, 2.8, 0.95], [13.0, 2.5, 0.92], [15.2, 2.3, 0.88],
    [21.6, -11.4, 0.90], [17.4, -11.5, 0.90], [24.2, -11.5, 0.85],
    [17.5, 7.6, 1.15], [14.2, 8.2, 1.1], [10.8, 9.2, 1.1], [4.0, 7.5, 1.15], [1.2, 6.2, 1.1],
    [-2.0, 4.4, 1.05], [-3.8, -1.2, 1.0], [21.0, 6.8, 1.05], [23.2, 6.4, 1.0],
  ]);

  scatterInstanced(fescueProto, matPoaBlue, [
    [22.3, -6.1, 1.05], [23.1, -5.7, 0.95], [22.4, -4.4, 1.1], [23.3, -3.1, 1.0],
    [22.4, -1.8, 1.05], [23.2, -1.2, 0.95], [22.4, 0.6, 1.05], [23.1, 1.3, 0.95], [23.9, -4.8, 1.0],
    [12.8, 2.0, 1.0], [14.2, 2.7, 1.05], [15.4, 2.9, 1.0], [17.4, 3.0, 1.05], [19.4, 2.8, 1.0],
    [20.4, 4.8, 1.0], [22.8, -11.3, 1.0], [19.5, -11.4, 1.0], [15.5, -11.5, 1.0],
    [15.8, 7.2, 1.1], [12.4, 8.6, 1.05], [8.5, 9.6, 1.1], [5.4, 8.6, 1.1],
    [2.6, 7.4, 1.05], [-0.5, 6.2, 1.05], [-3.2, 3.2, 1.05], [-4.1, 0.2, 1.0],
  ]);

  scatterInstanced(bronzeProto, matThemedaBronze, [
    [23.5, -4.8, 1.05], [23.4, -1.9, 1.05], [14.8, 2.4, 0.95], [18.8, 2.4, 1.0],
    [19.2, 6.8, 1.1], [16.5, 8.0, 1.1], [10.4, 9.8, 1.1], [3.5, 8.4, 1.15],
    [0.2, 7.0, 1.1], [-2.8, 5.2, 1.1], [-4.2, 0.8, 1.05], [24.2, -11.6, 1.0], [18.2, -11.6, 0.95],
  ]);

  scatterInstanced(shrubProto, matCushionSilver, [
    [22.3, -6.6, 1.0], [23.4, -6.2, 0.95], [22.9, -3.7, 1.05], [22.7, 0.2, 1.05], [24.0, -2.5, 1.0],
    [18.8, 3.2, 1.15], [14.0, 2.9, 1.0], [21.8, 4.4, 1.2], [22.6, 5.6, 1.25], [23.4, 6.0, 1.15],
    [20.2, 6.2, 1.15], [15.0, 7.6, 1.2], [11.4, 9.2, 1.25], [6.6, 9.2, 1.25],
    [2.0, 8.0, 1.2], [-1.8, 6.2, 1.2], [-4.0, 2.2, 1.15], [-4.2, -3.5, 1.15],
    [24.8, -11.3, 1.1], [23.2, -11.4, 1.05], [20.4, -11.5, 1.1], [16.4, -11.6, 1.05], [14.2, -11.5, 1.0],
  ]);

  scatterInstanced(shrubProto, matNativeSage, [
    [23.5, -2.5, 1.05], [23.4, 1.0, 1.1], [24.2, 0.2, 1.05], [15.5, 2.3, 1.1], [17.0, 2.2, 1.05],
    [19.8, 2.3, 1.0], [12.8, 3.0, 0.95], [23.2, 6.6, 1.2], [18.4, 8.2, 1.25],
    [13.4, 8.8, 1.2], [9.4, 10.0, 1.2], [4.8, 9.0, 1.25], [0.8, 7.6, 1.2],
    [-3.0, 4.2, 1.2], [-4.4, -2.5, 1.15], [22.2, -11.6, 1.1], [18.4, -11.7, 1.1], [14.8, -11.7, 1.05],
  ]);

  scatterInstanced(shrubProto, matDarkRosemary, [
    [22.4, -5.6, 0.95], [23.8, -5.8, 0.95], [16.2, 1.9, 1.0], [14.2, 1.8, 0.95], [22.2, 7.4, 1.15],
    [16.0, 9.6, 1.15], [7.8, 9.8, 1.2], [3.2, 8.8, 1.15], [-1.0, 7.2, 1.15],
    [-4.2, -0.5, 1.1], [25.2, -11.8, 1.05], [21.0, -11.8, 1.0],
  ]);

  // Colourful Nativegardenwithwindingpat.jpg eastern slope accents:
  // Deep emerald Lomandra clumps, golden-yellow native blooms, lavender-purple spikes & Kangaroo Paw!
  scatterInstanced(bronzeProto, matLomandra, [
    [23.1, -4.4, 1.15], [23.6, -2.8, 1.10], [23.4, -0.4, 1.15], [22.5, 1.1, 1.10],
    [18.6, 3.0, 1.05], [16.0, 3.4, 1.05], [14.2, 3.6, 1.00], [12.8, 6.4, 1.10],
    [19.2, 9.0, 1.15], [17.2, 9.6, 1.10],
  ]);

  scatterInstanced(shrubProto, matGoldFlower, [
    [23.3, -5.2, 1.05], [23.9, -3.4, 1.15], [23.2, -1.6, 1.05], [22.8, 0.8, 1.10],
    [19.4, 3.3, 1.05], [16.8, 3.5, 1.10], [14.0, 4.1, 1.00], [20.8, 5.2, 1.05],
    [18.8, 9.4, 1.15], [12.5, 7.4, 1.05],
    // Cosy native flowering border hugging the firepit bench & nook
    [5.5, 5.1, 1.05], [6.2, 7.8, 1.10], [9.5, 7.6, 1.05], [10.8, 4.6, 1.00],
  ]);

  scatterInstanced(shrubProto, matPurpleFlower, [
    [22.9, -6.0, 1.00], [23.6, -4.1, 1.10], [23.8, -1.9, 1.05], [22.2, 0.2, 1.05],
    [17.8, 3.1, 1.05], [15.2, 3.3, 1.00], [13.2, 4.3, 0.95], [19.8, 7.8, 1.10],
    [14.6, 9.6, 1.10],
    // Lavender spikes softening the back & sides of the firepit nook
    [7.5, 8.2, 1.05], [10.6, 6.8, 1.00],
  ]);

  scatterInstanced(shrubProto, matOrangeFlower, [
    [23.5, -2.9, 1.05], [22.6, -0.8, 1.00], [18.2, 2.9, 1.00],
    [14.8, 3.0, 0.95], [20.2, 6.0, 1.05], [13.2, 8.2, 1.05],
  ]);

  // Reference-photo dense Tasmanian native front rockery & wall/driveway foundation planting:
  // 1) Golden-lime Xanthorrhoea / Lomandra starburst hero clumps across the front slope
  const matLimeStarburst = new THREE.MeshStandardMaterial({
    color: 0xa6b83e, roughness: 0.78, side: THREE.DoubleSide,
  });
  const starburstProto = createGrassClumpGeo(56, 0.88, 0.62);
  scatterInstanced(starburstProto, matLimeStarburst, [
    [26.2, -3.6, 1.25], [24.6, -1.2, 1.10], [23.8, 1.6, 1.05],
    [25.4, -5.8, 0.95], [23.2, -4.8, 0.90],
  ]);

  // Helper for deliberate foundation / border planting outside frontGarden polygon
  // Strictly enforces lot boundary clearance AND keeps every plant completely off the concrete driveway!
  function scatterFoundation(geo, mat, placements, castShadow = true) {
    const valid = placements.filter(([x, z]) => {
      if (!insideLot(x, z, 0.48)) return false;
      if (x >= 6.4 && x <= 29.5) {
        const p = drivewayProfile(x);
        if (z <= p.leftZ + 0.34 && z >= p.rightZ - 0.38) return false;
      }
      return true;
    });
    if (!valid.length) return;
    const im = new THREE.InstancedMesh(geo, mat, valid.length);
    im.castShadow = castShadow;
    im.receiveShadow = true;
    const dummy = new THREE.Object3D();
    valid.forEach(([x, z, s], idx) => {
      dummy.position.set(x, terrainHeight(x, z) - 0.01, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(s, s * (0.88 + rng() * 0.24), s);
      dummy.updateMatrix();
      im.setMatrixAt(idx, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  }

  // 2) Vegetation between the sandstone steps and house skirt (x = 20.42) + western/NW side near entry
  //    (east of the x=13.18..17.10 concrete entry landing so walk-in to Door 1 stays 100% wide & clear!)
  //    + neat continuous shrub ribbon strictly inside the fence mulch border along the right-hand driveway!
  const rightFenceShrubs = (xs, scaleBase) => xs.map((x) => {
    const p = drivewayProfile(x);
    return [x, p.rightZ - 0.56, scaleBase];
  });

  scatterFoundation(shrubProto, matNativeSage, [
    // Between house skirt (x=20.0) and sandstone steps (x=20.84): full rounded evergreen cushions
    [20.42, -5.60, 1.18], [20.42, -3.95, 1.26], [20.42, -2.25, 1.22], [20.42, -0.60, 1.18],
    // Western/NW side near entry along Living wall (x = 17.65..20.08, clear of x<=17.10 entry landing!)
    [17.65, -7.25, 0.92], [18.55, -7.28, 1.08], [19.45, -7.32, 1.24], [20.08, -7.45, 1.38],
    ...rightFenceShrubs([14.2, 16.4, 18.6, 20.8, 23.0, 25.2], 1.18),
  ]);
  scatterFoundation(shrubProto, matCushionSilver, [
    // Alternating silver-blue cushions tucked between steps & skirt + along Living NW wall & driveway fence
    [20.42, -4.75, 1.08], [20.42, -3.10, 1.14], [20.42, -1.42, 1.10],
    [18.10, -7.35, 0.86], [19.00, -7.38, 0.98],
    ...rightFenceShrubs([15.3, 17.5, 19.7, 21.9, 24.1], 1.06),
  ]);
  scatterFoundation(bronzeProto, matLomandra, [
    // Spiky grass accents at the corners of the skirt strip & front rockery edge
    [20.40, -6.22, 1.05], [20.42, 0.15, 1.12], [19.75, -7.40, 1.02],
  ]);

  // Dense lush front-garden rockery infill (inside frontGarden polygon — bold, full shrubs & grasses like reference!)
  scatterInstanced(shrubProto, matNativeSage, [
    [23.3, -6.7, 1.65], [24.5, -6.8, 1.72], [25.9, -6.9, 1.68], [27.0, -6.1, 1.60],
    [23.6, -5.0, 1.58], [25.6, -4.8, 1.68], [27.3, -4.2, 1.65],
    [23.2, -2.5, 1.62], [24.6, -2.2, 1.55], [26.8, -2.2, 1.75],
    [23.5, -0.4, 1.60], [25.0, 0.6, 1.70], [26.2, 0.4, 1.62],
    [24.2, 2.8, 1.68], [22.8, 3.6, 1.55],
  ]);

  // 3) Lush lavender-purple flowering mounds, golden-green shrubs, silver-blue cushions & tall feathery grasses
  scatterInstanced(shrubProto, matPurpleFlower, [
    [24.0, -5.8, 1.55], [24.9, -4.2, 1.70], [26.4, -5.1, 1.68], [27.6, -5.2, 1.58],
    [23.8, -1.6, 1.62], [25.8, -1.6, 1.72], [24.2, 0.4, 1.65], [23.6, 2.4, 1.60],
  ]);
  scatterInstanced(shrubProto, matGoldFlower, [
    [25.2, -6.1, 1.55], [26.8, -6.6, 1.62], [24.1, -3.4, 1.58], [26.3, -3.0, 1.65],
    [25.2, -0.8, 1.56], [24.4, 1.6, 1.60],
  ]);
  scatterInstanced(shrubProto, matCushionSilver, [
    [23.8, -6.2, 1.52], [25.6, -7.2, 1.48], [26.6, -5.8, 1.55],
    [25.2, -2.8, 1.62], [26.6, -3.4, 1.60], [23.4, -1.2, 1.55],
    [25.6, -0.2, 1.62], [24.6, 1.8, 1.58],
  ]);
  scatterInstanced(featheryProto, matFeatheryGrass, [
    [24.5, -5.4, 1.55], [26.2, -6.2, 1.65], [27.4, -5.8, 1.55],
    [23.5, -3.6, 1.50], [25.8, -3.0, 1.68], [27.2, -3.2, 1.58],
    [24.8, -0.4, 1.58], [26.8, -1.2, 1.62],
    [23.5, 1.2, 1.52], [25.2, 2.2, 1.58],
  ]);
  scatterInstanced(bronzeProto, matLomandra, [
    [24.8, -6.6, 1.55], [26.5, -4.4, 1.65], [25.4, -1.8, 1.58], [24.0, 0.8, 1.52],
  ]);

  // 4) Warm sandstone/dolerite border rocks edging the front rockery along the driveway
  for (const [rx, rz, sx, sy, sz, sd] of [
    [23.4, -7.65, 0.52, 0.34, 0.46, 301],
    [24.5, -7.95, 0.58, 0.38, 0.48, 302],
    [25.6, -8.20, 0.48, 0.32, 0.44, 303],
    [26.7, -8.45, 0.62, 0.40, 0.52, 304],
    [25.2, -3.20, 0.56, 0.35, 0.50, 305],
    [24.0, -0.60, 0.52, 0.32, 0.48, 306],
    [25.6, 1.20, 0.58, 0.36, 0.48, 307],
  ]) {
    addBoulder(rx, rz, sx, sy, sz, sd);
  }

  // Loose drifts, with gaps and repeated species in groups rather than an
  // evenly spaced, alternating row. Each group varies in depth, scale and count.
  const plantDrifts = [[], [], [], [], []];
  for (const edge of [0, 3, 4, 5]) {
    const a = lotBoundary[edge], b = lotBoundary[(edge + 1) % lotBoundary.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let distance = 2 + rng(); distance < length - 1.5; distance += 3.3 + rng() * 2.0) {
      const species = Math.floor(rng() * plantDrifts.length);
      const centre = boundaryPoint(edge, distance / length, 0.85);
      const count = 3 + Math.floor(rng() * 4);
      for (let j = 0; j < count; j++) {
        const angle = rng() * Math.PI * 2, radius = Math.sqrt(rng()) * 1.05;
        plantDrifts[species].push([centre[0] + Math.cos(angle)*radius,
          centre[1] + Math.sin(angle)*radius, 0.62 + rng()*0.55]);
      }
    }
  }
  // Front garden islands: airy grasses above low silver foliage and a few
  // purple/gold accents. Leave open mulch between the groups and the rocks.
  const frontIslands = [[26.3,-3.4],[26.0,-1.0],[25.0,1.0],[21.0,3.5],[17.4,6.5],[14.5,8.0],[23.0,-2.4]];
  frontIslands.forEach(([x,z], island) => {
    for (let j=0;j<13;j++) {
      const angle=rng()*Math.PI*2, radius=Math.sqrt(rng())*(1.0 + island%2*0.35);
      const px=x+Math.cos(angle)*radius, pz=z+Math.sin(angle)*radius;
      if (inPolygon(px,pz,frontGarden)) plantDrifts[j<7 ? island%3 : 3 + j%2].push([px,pz,0.65+rng()*0.6]);
    }
  });
  scatterInstanced(fescueProto, matPoaBlue, plantDrifts[0]);
  scatterInstanced(shrubProto, matCushionSilver, plantDrifts[1]);
  scatterInstanced(featheryProto, matFeatheryGrass, plantDrifts[2]);
  scatterInstanced(shrubProto, matPurpleFlower, plantDrifts[3]);
  scatterInstanced(shrubProto, matGoldFlower, plantDrifts[4]);

  // Low, loose planting through the mulch along the rear wall and around the deck boulders.
  // Kept under window and subfloor-vent height, in uneven clusters, clear of the deck stairs and pits.
  scatterFoundation(fescueProto, matPoaBlue, [
    [0.5, 0.62, 0.62], [1.0, 0.80, 0.50], [3.7, 0.85, 0.66], [4.3, 0.70, 0.54], [4.9, 0.98, 0.60],
    [8.1, 0.60, 0.55], [15.1, 3.12, 0.62], [17.6, 2.90, 0.58],
  ]);
  scatterFoundation(shrubProto, matCushionSilver, [
    [1.6, 0.62, 0.52], [5.5, 0.80, 0.58], [7.3, 0.62, 0.50], [15.6, 3.10, 0.55],
  ]);
  scatterFoundation(shrubProto, matNativeSage, [
    [2.5, 0.60, 0.56], [6.0, 0.62, 0.50], [8.7, 0.62, 0.46], [18.3, 2.78, 0.50],
  ]);
  scatterFoundation(bronzeProto, matLomandra, [[3.1, 0.65, 0.55], [6.6, 0.75, 0.58], [14.6, 3.10, 0.52]]);

  // Multi-stemmed Silvery Eucalyptus & Olive Trees
  const matBark = new THREE.MeshStandardMaterial({ color: 0x62574b, roughness: 0.92 });
  function addNativeTree(x, z, height = 3.2, spread = 1.45, seed = 1, leafMat = matEucLeaf, parent = group) {
    const tr = seededRand(seed);
    const tg = new THREE.Group();
    tg.position.set(x, terrainHeight(x, z) - 0.04, z);
    const pos = [], norm = [], uv = [];
    const up = new THREE.Vector3(0, 1, 0);

    const addBranchCyl = (p0, p1, r0, r1) => {
      const dir = new THREE.Vector3().subVectors(p1, p0);
      const len = dir.length();
      if (len < 0.02) return;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 6), matBark);
      cyl.position.copy(p0).addScaledVector(dir, 0.5);
      cyl.quaternion.setFromUnitVectors(up, dir.normalize());
      cyl.castShadow = true;
      tg.add(cyl);
    };

    const tips = [];
    for (let s = 0; s < 3; s++) {
      const ba = (s / 3) * Math.PI * 2 + (tr() - 0.5) * 0.6;
      let p = new THREE.Vector3(Math.cos(ba) * 0.06, 0, Math.sin(ba) * 0.06);
      let rad = 0.055;
      for (let step = 0; step < 3; step++) {
        const lean = 0.14 + step * 0.12;
        const nxt = p.clone().add(new THREE.Vector3(
          Math.cos(ba + (tr() - 0.5) * 0.5) * lean,
          height * 0.21,
          Math.sin(ba + (tr() - 0.5) * 0.5) * lean
        ));
        addBranchCyl(p, nxt, rad, rad * 0.75);
        p = nxt;
        rad *= 0.75;
      }
      for (let b = 0; b < 4; b++) {
        const ang = ba + (b - 1.5) * 0.65 + (tr() - 0.5) * 0.3;
        const tip = p.clone().add(new THREE.Vector3(
          Math.cos(ang) * spread * (0.36 + tr() * 0.44),
          height * (0.20 + tr() * 0.24),
          Math.sin(ang) * spread * (0.36 + tr() * 0.44)
        ));
        addBranchCyl(p, tip, rad, 0.012);
        tips.push(tip);
      }
    }

    for (const tip of tips) {
      for (let k = 0; k < 14; k++) {
        const c = tip.clone().add(new THREE.Vector3((tr() - 0.5) * 0.95, (tr() - 0.45) * 0.80, (tr() - 0.5) * 0.95));
        const sz = 0.58 + tr() * 0.38;
        const yaw = tr() * Math.PI, pitch = (tr() - 0.5) * 0.7;
        const right = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(sz * 0.5);
        const upV = new THREE.Vector3(-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)).multiplyScalar(sz * 0.5);
        const p0 = c.clone().sub(right).sub(upV), p1 = c.clone().add(right).sub(upV);
        const p2 = c.clone().add(right).add(upV), p3 = c.clone().sub(right).add(upV);
        const n = c.clone().sub(new THREE.Vector3(0, height * 0.6, 0)).normalize();
        const vs = [p0, p1, p2, p0, p2, p3];
        const uvs = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
        for (let m = 0; m < 6; m++) {
          pos.push(vs[m].x, vs[m].y, vs[m].z);
          norm.push(n.x, n.y, n.z);
          uv.push(uvs[m][0], uvs[m][1]);
        }
      }
    }

    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    lGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    lGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const canopy = new THREE.Mesh(lGeo, leafMat);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    tg.add(canopy);
    parent.add(tg);
    return canopy;
  }

  // Keep the three existing trees in the rear border, inside the corrected fence.
  [0.42, 0.67, 0.86].forEach((t, i) => {
    const [x, z] = boundaryPoint(4, t, 1.8);
    addNativeTree(x, z, 2.7 + i * 0.2, 1.15, 506 + i);
  });

  // 7. Stepped Dark Vertical-Slat Boundary Fences (Open front garden frontage matching 01 & 02!)
  function addSlattedFence(p0, p1) {
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const totalLen = Math.hypot(dx, dz);
    const ang = Math.atan2(-dz, dx);
    const count = Math.floor(totalLen / 0.14);
    // Standard Australian boundary fence: 1.8m visible height above ground.
    // Slats/posts are sunk 0.08m into the terrain, so the members are longer.
    const fenceTop = 1.8;
    const embed = 0.08;
    const fenceH = fenceTop + embed;

    const slatGeo = new THREE.BoxGeometry(0.065, fenceH, 0.025);
    const im = new THREE.InstancedMesh(slatGeo, matFence, count + 1);
    im.castShadow = true;
    im.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i <= count; i++) {
      const t = i / Math.max(1, count);
      const x = p0[0] + dx * t, z = p0[1] + dz * t;
      dummy.position.set(x, terrainHeight(x, z) + fenceH / 2 - embed, z);
      dummy.rotation.set(0, ang, 0);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    group.add(im);

    const bays = Math.max(1, Math.round(totalLen / 2.4));
    for (let b = 0; b < bays; b++) {
      const t0 = b / bays, t1 = (b + 1) / bays;
      const ax = p0[0] + dx * t0, az = p0[1] + dz * t0;
      const bx = p0[0] + dx * t1, bz = p0[1] + dz * t1;
      const ay = terrainHeight(ax, az), by = terrainHeight(bx, bz);
      const bayLen = Math.hypot(bx - ax, bz - az);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = (ay + by) / 2;
      for (const ry of [0.22, fenceTop - 0.04]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(bayLen, 0.045, 0.045), matFence);
        rail.position.set(mx, my + ry - 0.06, mz);
        rail.rotation.y = ang;
        rail.rotation.z = Math.atan2(by - ay, bayLen);
        group.add(rail);
      }
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, fenceH + 0.1, 0.065), matFence);
      post.position.set(ax, ay + fenceH / 2 - embed, az);
      post.rotation.y = ang;
      post.castShadow = true;
      group.add(post);
    }
  }

  // Rev04 lot outline with the original crossover opening. The driveway now
  // tapers through this opening, so no fence sections need cutting back.
  const { west, crossoverWest, crossoverEast, eastNorth, eastSouth, south } = siteCorners;
  addSlattedFence(west, crossoverWest);

  // Letterbox pier on the 5.82m frontage just east of the crossover: clear of the
  // driveway edge, ~4m from the water meter / NBN connection at the eastNorth end.
  // Slot and house number face the street; the fence resumes beyond the pier.
  {
    const ux = eastNorth[0] - crossoverEast[0], uz = eastNorth[1] - crossoverEast[1];
    const len = Math.hypot(ux, uz);
    const dirX = ux / len, dirZ = uz / len;
    const outX = dirZ, outZ = -dirX; // street-facing normal (away from the lot)
    const along = 0.60, inset = 0.20, pierW = 0.36;
    const px = crossoverEast[0] + dirX * along - outX * inset;
    const pz = crossoverEast[1] + dirZ * along - outZ * inset;
    const gy = terrainHeight(px, pz);

    const mailbox = new THREE.Group();
    mailbox.name = 'Letterbox_Pier';
    mailbox.position.set(px, gy, pz);
    mailbox.rotation.y = Math.atan2(outX, outZ); // local +Z faces the street
    const part = (name, w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.name = name;
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      mailbox.add(m);
      return m;
    };
    // Dark Monument pier (matches fence) with a Corten letterbox on top.
    part('Letterbox_Pier_Body', pierW, 1.05, pierW, 0, 0.475, 0, matFence);
    part('Letterbox_Corten_Box', 0.34, 0.30, 0.40, 0, 1.10, 0, matCorten);
    part('Letterbox_Lid', 0.37, 0.02, 0.43, 0, 1.26, 0, matCorten);
    const matSlot = new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.6 });
    part('Letterbox_Slot', 0.24, 0.028, 0.012, 0, 1.17, 0.201, matSlot);

    // House number "6" on the street face of the pier.
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d8d4cc';
    ctx.font = '600 104px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('6', 64, 70);
    const numTex = new THREE.CanvasTexture(c);
    numTex.colorSpace = THREE.SRGBColorSpace;
    const num = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.16),
      new THREE.MeshStandardMaterial({ map: numTex, transparent: true, roughness: 0.5 })
    );
    num.name = 'Letterbox_House_Number';
    num.position.set(0, 0.72, pierW / 2 + 0.002);
    mailbox.add(num);
    group.add(mailbox);

    const fenceStart = [
      crossoverEast[0] + dirX * (along + pierW / 2 + 0.02),
      crossoverEast[1] + dirZ * (along + pierW / 2 + 0.02),
    ];
    addSlattedFence(fenceStart, eastNorth);
  }
  addSlattedFence(eastNorth, eastSouth);
  addSlattedFence(eastSouth, south);
  addSlattedFence(south, west);
  for (const run of neighbourFenceRuns) {
    for (let i = 1; i < run.length; i++) addSlattedFence(run[i - 1], run[i]);
  }

  // 8. Architectural Warm Bollards
  function addBollard(x, z) {
    const gy = terrainHeight(x, z);
    const bg = new THREE.Group();
    bg.position.set(x, gy, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.54, 0.085), matBollard);
    body.position.y = 0.24;
    body.castShadow = true;
    bg.add(body);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.07, 0.092), matWarmLED);
    lens.position.y = 0.44;
    bg.add(lens);
    // Garden Ideas paves over this spot, so the light goes with the old firepit.
    (Math.hypot(x - gardenSeat.x, z - gardenSeat.z) < gardenSeat.r ? oldFirepit : group).add(bg);
  }

  // Keep every bollard strictly off the concrete driveway, off the sandstone steps & stone pathway,
  // and cleanly inside the boundary fences!
  for (const [bx, bz] of [
    [24.4, -11.45], [20.6, -11.65], [16.8, -12.75],
    [23.35, -6.35], [23.15, -2.05],
    [17.35, 3.05],
    [9.75, 3.20], [12.15, 6.75],
  ]) {
    if (insideLot(bx, bz, 0.55)) addBollard(bx, bz);
  }

  // 9. Believable Neighbouring Homes (with recessed framed glazing, sills, eaves & gutters)
  const matNWin = new THREE.MeshPhysicalMaterial({
    color: 0x18212b,
    roughness: 0.06,
    metalness: 0.12,
    reflectivity: 0.9,
    clearcoat: 0.85,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.25,
  });
  const matNFrame = new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.45, metalness: 0.45 });
  const matNGutter = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.48, metalness: 0.35 });
  function addNeighbourHouse(x, z, w, d, h, rotY, wallCol, roofCol, garage) {
    const ng = new THREE.Group();
    ng.position.set(x, terrainHeight(x, z) - 0.45, z);
    ng.rotation.y = rotY;
    const wm = new THREE.MeshStandardMaterial({ color: wallCol, roughness: 0.88 });
    const rm = new THREE.MeshStandardMaterial({ color: roofCol, roughness: 0.50, metalness: 0.30 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    ng.add(body);

    const rShape = new THREE.Shape();
    rShape.moveTo(-w / 2 - 0.58, 0);
    rShape.lineTo(w / 2 + 0.58, 0);
    rShape.lineTo(0, 2.35);
    rShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: d + 1.16, bevelEnabled: false });
    rGeo.translate(0, h, -(d + 1.16) / 2);
    const roof = new THREE.Mesh(rGeo, rm);
    roof.castShadow = true;
    roof.receiveShadow = true;
    ng.add(roof);

    // Eaves fascia & gutter bars along both sides so roofs have real architectural trim
    for (const sx of [-1, 1]) {
      const gutter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, d + 1.18), matNGutter);
      gutter.position.set(sx * (w / 2 + 0.58), h - 0.04, 0);
      ng.add(gutter);
    }

    if (garage) {
      const gz = garage.face * (d / 2 + 0.02);
      const door = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.35, 0.08), rm);
      door.position.set(garage.x, 1.18, gz);
      ng.add(door);
      // Subtle horizontal panel seams on neighbour garage door
      for (const gy of [0.55, 1.12, 1.68]) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.025, 0.095), matNFrame);
        seam.position.set(garage.x, gy, gz);
        ng.add(seam);
      }
    }

    const addFramedNeighbourWin = (wx, wy, wz, ww, wh, rot) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rot;
      // Outer matte-black frame + projecting sill
      const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.08, wh + 0.08, 0.09), matNFrame);
      wg.add(frame);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.14, 0.035, 0.13), matNFrame);
      sill.position.set(0, -wh / 2 - 0.03, 0.02);
      wg.add(sill);
      // Reflective glazed pane + vertical center mullion
      const pane = new THREE.Mesh(new THREE.BoxGeometry(ww - 0.04, wh - 0.04, 0.098), matNWin);
      wg.add(pane);
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.045, wh - 0.02, 0.106), matNFrame);
      wg.add(mul);
      ng.add(wg);
    };

    const frontFaceZ = (garage?.face === 1 ? -1 : 1) * (d / 2 + 0.02);
    for (const wx of [-w * 0.28, 0, w * 0.28]) {
      addFramedNeighbourWin(wx, h * 0.54, frontFaceZ, 1.42, 1.28, 0);
    }
    for (const wz of [-d * 0.25, d * 0.25]) {
      addFramedNeighbourWin(w / 2 + 0.02, h * 0.54, wz, 1.48, 1.28, Math.PI / 2);
    }
    group.add(ng);
  }

  // Three simplified building footprints across the southern boundary, registered
  // to the same west and south corners as the PlanBuild map (certificate p. 38).
  const rearBearing = Math.atan2(west[1] - south[1], south[0] - west[0]);
  addNeighbourHouse(-24.95, -35.60, 10.0, 21.0, 3.4, rearBearing, 0xb5b1a8, 0x363a40);
  addNeighbourHouse(-32.88, -16.97, 13.8, 21.5, 3.3, rearBearing, 0xc3beb5, 0x3f444c);
  addNeighbourHouse(-33.01, 1.91, 13.0, 19.0, 3.4, rearBearing, 0x9e978e, 0x383c42);

  // Indicative Highview homes with garage faces at the driveway endpoints.
  addNeighbourHouse(7, -32, 8.5, 12, 3.3, 0, 0xc3beb5, 0x3f444c, { x: -2, face: 1 });
  // 8 Highview Court (Lot 7, eastern neighbour) — registered to shared 21.72m boundary (eastSouth -> south)
  {
    const nx = -2.72, nz = 20.53;
    const ng = new THREE.Group();
    ng.name = 'Neighbour_8_Highview_Court';
    ng.position.set(nx, -1.85, nz); // sits flush on Lot 7 cut-and-fill pad
    ng.rotation.y = -1.827; // local +X = into Lot 7, local +Z = along 21.72m boundary toward south

    const matBrick = new THREE.MeshStandardMaterial({
      map: textures.besserBlock.map,
      bumpMap: textures.besserBlock.bumpMap,
      bumpScale: 0.025,
      color: 0x706b64, // Island Block Bricks for the Future (warm mid-charcoal brick tone, TBC)
      roughness: 0.88,
    });
    const matCharred = new THREE.MeshStandardMaterial({ color: 0x252629, roughness: 0.82 }); // Intergrain Charred Black Weathergroove
    const matRoof = new THREE.MeshStandardMaterial({ color: 0x363a40, roughness: 0.48, metalness: 0.32 });
    const matDeck = new THREE.MeshStandardMaterial({ color: 0x7d6146, roughness: 0.85 });
    const matRet = new THREE.MeshStandardMaterial({ color: 0x8c8880, roughness: 0.90 });
    const matDoor = new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.55, metalness: 0.25 });

    const part = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      ng.add(m);
      return m;
    };

    // Main body split around the recessed East Alfresco (no roof over Alfresco!)
    const W = 17.6, D = 17.0, H = 3.05;
    const alfW = 4.2, alfD = 6.6, alfX = W / 2 - alfW / 2, alfZ = -1.6;
    // West/Central wing (Garage, Office, Bath, Bed4, Bed2, Bed3, Rumpus, Laundry): full depth D, width W - alfW
    const mainW = W - alfW;
    part(mainW, H, D, -alfW / 2, H / 2, 0, matBrick);
    // South-East wing (Master, WIR, Ensuite): full width to East wall behind Alfresco
    const masterD = D / 2 - (alfZ + alfD / 2); // ~6.8m
    part(alfW, H, masterD, alfX, H / 2, D / 2 - masterD / 2, matBrick);

    // Projecting NE Living/Dining front wing (8.6m W x 3.7m D) with Charred Black Weathertex upper cladding
    const lw = 8.6, ld = 3.7, lx = W / 2 - lw / 2, lz = -D / 2 - ld / 2;
    part(lw, 0.85, ld, lx, 0.425, lz, matBrick);
    part(lw, H - 0.85, ld, lx, 0.85 + (H - 0.85) / 2, lz, matCharred);
    // Connect Living/Dining south wall down to Alfresco north edge
    const livBackD = (alfZ - alfD / 2) - (-D / 2); // ~3.6m
    if (livBackD > 0.1) {
      part(alfW, 0.85, livBackD, alfX, 0.425, -D / 2 + livBackD / 2, matBrick);
      part(alfW, H - 0.85, livBackD, alfX, 0.85 + (H - 0.85) / 2, -D / 2 + livBackD / 2, matCharred);
    }
    // 3 large NE Living/Dining windows (W01, W02, W03)
    for (const wx of [lx - 2.6, lx, lx + 2.6]) {
      part(1.85, 1.80, 0.08, wx, 1.75, lz - ld / 2 - 0.02, matNWin);
    }

    // Garage (west side) + Charred Black cladding + 5.0m panel-lift door + brick columns
    part(7.0, 0.90, 0.12, -W / 2 + 3.5, 2.60, -D / 2 - 0.04, matCharred);
    part(5.0, 2.35, 0.08, -W / 2 + 3.8, 1.18, -D / 2 - 0.03, matDoor); // Garage door (PLD2450)
    part(1.10, H, 0.78, -W / 2 + 0.55, H / 2, -D / 2 - 0.20, matBrick); // 1105x780 brick column
    part(0.35, H, 0.35, -W / 2 + 7.20, H / 2, -D / 2 - 0.08, matBrick); // 350x350 brick column
    // Recessed Entry Porch & Door (D01 + sidelight)
    part(2.0, H - 0.85, 0.10, 0.4, 0.85 + (H - 0.85) / 2, -D / 2 - 0.02, matCharred);
    part(1.2, 2.20, 0.08, 0.4, 1.10, -D / 2 - 0.05, matDoor);

    // North-Western Elevation windows (facing our 21.72m boundary, local -X): W14, D06, W13, W12
    part(0.08, 0.65, 2.40, -W / 2 - 0.02, 1.95, -5.0, matNWin);        // W14 (Garage highlight)
    part(0.08, 2.15, 2.10, -W / 2 - 0.02, 1.08, 0.2, matNWin);         // D06 (Office/Golf Sim sliding door)
    part(0.08, 0.75, 0.90, -W / 2 - 0.02, 1.85, 3.2, matNWin);         // W13 (WC highlight)
    part(0.08, 0.95, 1.10, -W / 2 - 0.02, 1.75, 4.8, matNWin);         // W12 (Bath window)

    // Recessed East Alfresco Deck (4.2m x 6.6m, OPEN TO SKY — no roof over it!) + retaining wall + balustrade + SE windows
    part(alfW, 0.20, alfD, alfX, 0.55, alfZ, matDeck);
    part(alfW, 0.90, 0.30, alfX, 0.25, alfZ + alfD / 2 - 0.15, matRet);
    part(0.06, 1.00, alfD, W / 2 - 0.03, 1.15, alfZ, matNWin);
    part(0.08, 2.10, 2.10, W / 2 + 0.02, 1.55, lz - 0.6, matNWin);     // W04 (Dining)
    part(0.08, 2.10, 2.10, W / 2 + 0.02, 1.55, lz + 2.0, matNWin);     // W05 (Living)
    part(0.08, 2.15, 2.40, alfX - alfW / 2 + 0.02, 1.55, alfZ - 0.6, matNWin); // D03 (Rumpus alfresco door)
    part(2.00, 2.15, 0.08, alfX, 1.55, alfZ - alfD / 2 - 0.02, matNWin);       // D02 (Living->Alfresco)
    part(0.08, 2.10, 2.10, W / 2 + 0.02, 1.55, 4.8, matNWin);          // W06 (Master)
    part(0.08, 0.65, 1.20, W / 2 + 0.02, 2.15, 7.1, matNWin);          // W07 (Ensuite highlight)

    // South-Western Rear Elevation (local +Z): D05 (Store) + W11 (Bed 4), W10 (Bed 2), W09 (Bed 3), W08 (Ensuite)
    part(1.00, 2.15, 0.08, -7.2, 1.08, D / 2 + 0.02, matDoor);         // D05 Store door
    for (const wx of [-4.2, -0.8, 2.6]) {
      part(1.45, 1.25, 0.08, wx, 1.65, D / 2 + 0.02, matNWin);         // W11, W10, W09
    }
    part(0.65, 1.00, 0.08, 6.5, 1.75, D / 2 + 0.02, matNWin);          // W08 (Ensuite)

    // Lot 7 Cut-and-Fill Retaining Wall (1.4m block wall along 21.72m boundary) & Concrete Driveway Apron
    part(0.24, 1.40, 17.8, -W / 2 - 1.15, 0.55, 0.2, matRet);          // West boundary retaining wall
    part(9.8, 0.08, 4.4, -3.9, 0.04, -D / 2 - 2.2, matRet);            // Concrete driveway apron in front of Garage & Porch

    // 22.5-deg Custom Orb hipped main roof (ridge running W-E along X, 6.995m total height) + NE Living gable wing
    const addHipRoofX = (rw, rd, rx, ry, rz, pitchDeg = 22.5) => {
      const tanP = Math.tan((pitchDeg * Math.PI) / 180);
      const ridgeH = (rd / 2) * tanP;
      const hipInset = Math.min(rw / 2 - 0.5, rd / 2);
      const x0 = -rw / 2, x1 = rw / 2, z0 = -rd / 2, z1 = rd / 2;
      const rx0 = x0 + hipInset, rx1 = x1 - hipInset;
      const verts = new Float32Array([
        // South slope
        x0, 0, z1,  x1, 0, z1,  rx1, ridgeH, 0,
        x0, 0, z1,  rx1, ridgeH, 0,  rx0, ridgeH, 0,
        // North slope
        x1, 0, z0,  x0, 0, z0,  rx0, ridgeH, 0,
        x1, 0, z0,  rx0, ridgeH, 0,  rx1, ridgeH, 0,
        // West hip
        x0, 0, z0,  x0, 0, z1,  rx0, ridgeH, 0,
        // East hip
        x1, 0, z1,  x1, 0, z0,  rx1, ridgeH, 0,
      ]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      const rm = new THREE.Mesh(geo, matRoof);
      rm.position.set(rx, ry, rz);
      rm.castShadow = true;
      rm.receiveShadow = true;
      ng.add(rm);
    };
    const addGableRoofZ = (rw, rd, rx, ry, rz, ridgeH) => {
      const s = new THREE.Shape();
      s.moveTo(-rw / 2, 0);
      s.lineTo(rw / 2, 0);
      s.lineTo(0, ridgeH);
      s.closePath();
      const rg = new THREE.ExtrudeGeometry(s, { depth: rd, bevelEnabled: false });
      rg.translate(0, 0, -rd / 2);
      const rm = new THREE.Mesh(rg, matRoof);
      rm.position.set(rx, ry, rz);
      rm.castShadow = true;
      ng.add(rm);
    };
    // Main W-E hipped roof goes right to the SE corner (covering the recessed Alfresco), matching SE & NE elevations
    addHipRoofX(W + 1.1, D + 1.1, 0, H, 0, 23.5);
    // Projecting Living/Dining wing: 22.5 deg gable facing NE (-Z) tying back into main hipped roof
    addGableRoofZ(lw + 0.9, ld + 4.5, lx, H, lz + 1.6, 1.97);
    // Chimney flue over Living
    const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.4, 12), matDoor);
    flue.position.set(lx + 3.2, H + 2.0, lz);
    ng.add(flue);

    group.add(ng);
  }

  // Livability audit item 16: Stair B landing and freestanding fold-down clothesline.
  {
    const laundry = new THREE.Group();
    laundry.name = 'Outdoor_Clothesline_And_Stair_B_Landing';
    const box = (name, w, h, d, x, y, z, mat) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.name = name;
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      laundry.add(mesh);
      return mesh;
    };
    // Stair B ends at x=13.15 - 5*0.34 = 11.45, travelling toward -X.
    // Meet the existing bottom tread top; the landing extends outward from its nosing.
    const landingTop = terrainHeight(13.15 - 1.80, 1.66) + 0.025;
    const landingEdge = 11.43;
    const landingX = landingEdge - 0.60;
    box('Stair_B_Landing_1200x1200', 1.20, 0.18, 1.20,
      landingX, landingTop - 0.09, 1.66, matConcrete);

    // The existing garden steps provide clothesline access; no separate path.

    // (Outdoor fold-down clothesline removed by owner; its level paver pad stays as a
    //  small sunny sitting / pot area beside the NE garden steps.)
    // 600x600 sandstone pavers on the level bench (terrain.js clothesPad), laid in a
    // 4 x 3 grid with grass joints, under and in front of the line beside the NE steps.
    const matPaver = new THREE.MeshStandardMaterial({
      map: textures.rock.map,
      bumpMap: textures.rock.bumpMap,
      bumpScale: 0.02,
      color: 0xe0c9a6,
      roughness: 0.9,
    });
    const paver = 0.60, jointX = 0.08, jointZ = 0.05;
    const paverGeo = new THREE.BoxGeometry(paver, 0.04, paver);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 3; r++) {
        const px = clothesPad.x0 + 0.025 + paver / 2 + c * (paver + jointX);
        const pz = clothesPad.z0 + paver / 2 + r * (paver + jointZ);
        const slab = new THREE.Mesh(paverGeo, matPaver);
        slab.name = 'Clothesline_Paver';
        slab.position.set(px, clothesPad.y + 0.01, pz);
        slab.castShadow = true;
        slab.receiveShadow = true;
        laundry.add(slab);
      }
    }

    group.add(laundry);
  }

  // Three-bin bay on the west side of the garage, beyond its z=-14.13 wall.
  // The x=0 side is the south side; keep Door 13 and its route clear.
  // Pad is 0.95m deep x 2.20m long; a separate 1m aisle joins the garage-side path.
  {
    const bay = new THREE.Group();
    bay.name = 'Wheelie_Bin_Bay_2200x950';
    const baseY = 0.51;
    const part = (w, h, d, x, y, z, mat, parent = bay) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    part(2.20, 0.16, 0.95, 3.24, baseY - 0.08, -16.40, matConcrete);
    // Metre-wide working aisle connects directly to the garage's west-side path.
    part(2.20, 0.10, 1.30, 3.24, 0.45, -15.30, matConcrete);
    // Continuous route from the side door around the NW garage corner to driveway.
    part(1.0, 0.10, 5.48, -0.50, 0.45, -12.39, matConcrete);
    part(6.48, 0.10, 1.0, 3.24, 0.45, -14.63, matConcrete);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x303b36, roughness: 0.88 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x17191a, roughness: 0.93 });
    // Indicative waste-stream lid colours; bin bodies are nominal 240L envelopes.
    const bins = [
      ['General_Waste', 0xb4453c],
      ['Recycling', 0xe5bd35],
      ['Organics', 0x4b8c43],
    ];
    bins.forEach(([name, colour], i) => {
      const bin = new THREE.Group();
      bin.name = `Wheelie_Bin_${name}`;
      bin.position.set(2.53 + i * 0.71, baseY, -16.40);
      bin.rotation.y = -Math.PI / 2;
      // Tapered moulded body: local front is +X, facing the clear access aisle.
      const shape = new THREE.CylinderGeometry(1, 0.81, 0.84, 4, 1);
      shape.rotateY(Math.PI / 4);
      shape.scale(0.46, 1, 0.39);
      const body = new THREE.Mesh(shape, bodyMat);
      body.position.y = 0.55;
      body.castShadow = true;
      body.receiveShadow = true;
      bin.add(body);
      const lidMat = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.72 });
      part(0.74, 0.065, 0.61, 0, 0.995, 0, lidMat, bin);
      part(0.045, 0.045, 0.42, -0.36, 0.96, 0, bodyMat, bin);
      part(0.045, 0.045, 0.20, 0.35, 1.01, 0, lidMat, bin);
      for (const z of [-0.255, 0.255]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.065, 16), wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(-0.24, 0.10, z);
        wheel.castShadow = true;
        bin.add(wheel);
      }
      bay.add(bin);
    });
    // Back and end screens; the side facing the garage/path stays open.
    for (const x of [2.16, 4.32]) {
      for (const z of [-16.86, -15.94]) {
        part(0.05, 1.25, 0.05, x, baseY + 0.625, z, matFence);
      }
    }
    for (let i = 0; i < 10; i++) {
      const y = baseY + 0.075 + i * 0.12;
      part(2.20, 0.075, 0.035, 3.24, y, -16.88, matFence);
      for (const x of [2.16, 4.32]) {
        part(0.035, 0.075, 0.95, x, y, -16.40, matFence);
      }
    }
    // Opaque 1.65m Monument screen hides the bins from the driveway (+X).
    // Extend past the bin fronts to block diagonal views from the garage apron;
    // finish before the west-side path (z=-15.13..-14.13) so access stays open.
    const privacyHeight = 1.65;
    const screenX = 4.40, screenBackZ = -16.90, screenFrontZ = -15.18;
    part(0.045, privacyHeight, screenFrontZ - screenBackZ,
      screenX, baseY + privacyHeight / 2, (screenBackZ + screenFrontZ) / 2, matFence);
    for (const z of [screenBackZ, screenFrontZ]) {
      part(0.065, privacyHeight + 0.04, 0.065,
        screenX, baseY + privacyHeight / 2, z, matFence);
    }
    // Closed opaque access gates also block oblique views over the working aisle.
    // Two leaves open toward the aisle for rolling bins out; the path stays clear.
    for (const x of [2.71, 3.81]) {
      const gate = part(1.085, privacyHeight, 0.045,
        x, baseY + privacyHeight / 2, -15.90, matFence);
      gate.name = 'Bin_Bay_Privacy_Access_Gate';
      part(0.035, 0.18, 0.04,
        x < 3.24 ? 3.19 : 3.33, baseY + 0.95, -15.855, matTimber);
    }
    group.add(bay);
  }

  // =========================================================
  // 10. ARCHITECTURAL SCALE FIGURE (175cm / 1.75m tall person standing right in front of Door 1!)
  // =========================================================
  {
    const px = 14.41;
    const pz = -7.35;
    const py = 0.00; // flush on top of solid brushed-concrete entry porch slab (y = 0.00)
    const person = new THREE.Group();
    person.name = 'Scale_Person_175cm';
    person.position.set(px, py, pz);
    person.rotation.y = 0.25; // facing slightly toward the front door & camera

    const matShoes = new THREE.MeshStandardMaterial({ color: 0x3a322c, roughness: 0.8 });
    const matPants = new THREE.MeshStandardMaterial({ color: 0x2d3540, roughness: 0.88 });
    const matTop = new THREE.MeshStandardMaterial({ color: 0x6b7766, roughness: 0.85 });
    const matSkin = new THREE.MeshStandardMaterial({ color: 0xd9b394, roughness: 0.72 });
    const matHair = new THREE.MeshStandardMaterial({ color: 0x2f251e, roughness: 0.85 });

    const addPart = (geo, mat, x, y, z, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, 0, rz);
      m.castShadow = true;
      m.receiveShadow = true;
      person.add(m);
      return m;
    };

    // Total height = 1.750m exact (soles at y=0.00 -> crown of head at y=1.75)
    // Shoes (0.00 -> 0.08)
    addPart(new THREE.BoxGeometry(0.10, 0.075, 0.25), matShoes, -0.10, 0.038, 0.03);
    addPart(new THREE.BoxGeometry(0.10, 0.075, 0.25), matShoes, 0.10, 0.038, -0.02);
    // Legs (0.08 -> 0.86)
    addPart(new THREE.CapsuleGeometry(0.068, 0.66, 6, 12), matPants, -0.095, 0.47, 0.01, 0.03, 0);
    addPart(new THREE.CapsuleGeometry(0.068, 0.66, 6, 12), matPants, 0.095, 0.47, -0.01, -0.03, 0);
    // Pelvis / hips (0.82 -> 0.96)
    addPart(new THREE.BoxGeometry(0.32, 0.16, 0.18), matPants, 0, 0.88, 0);
    // Torso / sweater (0.95 -> 1.44)
    addPart(new THREE.CylinderGeometry(0.185, 0.155, 0.49, 14), matTop, 0, 1.195, 0);
    // Shoulders
    addPart(new THREE.CapsuleGeometry(0.075, 0.28, 6, 12), matTop, 0, 1.41, 0, 0, Math.PI / 2);
    // Relaxed arms (1.38 -> 0.84)
    addPart(new THREE.CapsuleGeometry(0.048, 0.44, 6, 10), matTop, -0.22, 1.14, 0.01, 0.04, 0.08);
    addPart(new THREE.CapsuleGeometry(0.048, 0.44, 6, 10), matTop, 0.22, 1.14, -0.01, -0.04, -0.08);
    // Hands
    addPart(new THREE.SphereGeometry(0.042, 10, 10), matSkin, -0.24, 0.87, 0.02);
    addPart(new THREE.SphereGeometry(0.042, 10, 10), matSkin, 0.24, 0.87, -0.02);
    // Neck (1.44 -> 1.54)
    addPart(new THREE.CylinderGeometry(0.052, 0.058, 0.11, 12), matSkin, 0, 1.49, 0);
    // Head (center 1.635, radius 0.115 -> exact crown at y = 1.750m!)
    const head = addPart(new THREE.SphereGeometry(0.108, 16, 16), matSkin, 0, 1.635, 0);
    head.scale.set(0.92, 1.06, 0.98);
    // Hair cap (crown at y = 1.750m)
    const hair = addPart(new THREE.SphereGeometry(0.112, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), matHair, 0, 1.642, -0.008);
    hair.scale.set(0.94, 1.04, 1.0);

    // Hide low-poly mannequin by default so architectural hero views stay photorealistic
    person.visible = false;
    group.add(person);
  }

  // =========================================================
  // 10b. Spa on a plain pad outside the master bedroom (owner idea, not on the plans)
  {
    const spaRng = seededRand(4242);
    const kinds = {
      sage: [shrubProto, matNativeSage], silver: [shrubProto, matCushionSilver], purple: [shrubProto, matPurpleFlower],
      poa: [fescueProto, matPoaBlue], lomandra: [bronzeProto, matLomandra], bronze: [bronzeProto, matThemedaBronze],
    };
    buildSpaCourt(group, {
      timber: matTimber, dark: matFence, concrete: matConcrete, rock: matRock, firepit: oldFirepit, boulder: addBoulder,
      tree: (x, z, height, spread, seed, parent) => addNativeTree(x, z, height, spread, seed, matEucLeaf, parent),
      plant(kind, list, parent = group) {
        if (!list.length) return;
        const [geo, mat] = kinds[kind];
        const im = new THREE.InstancedMesh(geo, mat, list.length);
        const d = new THREE.Object3D();
        list.forEach(([x, z, s], i) => {
          d.position.set(x, terrainHeight(x, z) - 0.01, z);
          d.rotation.y = spaRng() * Math.PI * 2;
          d.scale.setScalar(s * (0.92 + spaRng() * 0.16));
          d.updateMatrix();
          im.setMatrixAt(i, d.matrix);
        });
        im.castShadow = im.receiveShadow = true;
        parent.add(im);
      },
    });
  }

  // 11. GARDEN IDEAS: owner's options, not on the plans. Hidden until switched on.
  // =========================================================
  {
    const ideas = new THREE.Group();
    ideas.name = 'Garden_Ideas';
    ideas.visible = false;
    group.add(ideas);
    const add = (geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      ideas.add(m);
      return m;
    };
    const plant = (geo, mat, list) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      const d = new THREE.Object3D();
      list.forEach(([x, z, scale, lift = 0], i) => {
        d.position.set(x, seatGround(x, z) - 0.01 + lift, z);
        d.rotation.y = rng() * Math.PI * 2;
        d.scale.setScalar(scale * (0.92 + rng() * 0.16));
        d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
      });
      im.castShadow = im.receiveShadow = true;
      ideas.add(im);
    };

    // a) Fire seat: level flagstone circle off the deck-stair path. The curved bench backs onto
    //    the lawn and faces the deck and the view.
    const { x: sx, z: sz, r: sr } = gardenSeat;
    const top = gardenSeat.y;
    const disc = new THREE.CircleGeometry(sr, 48).rotateX(-Math.PI / 2);
    for (let i = 0; i < disc.attributes.uv.count; i++) {
      disc.attributes.uv.setXY(i, disc.attributes.position.getX(i) * 0.45, disc.attributes.position.getZ(i) * 0.45);
    }
    add(disc, matSandstone, sx, top, sz);
    add(new THREE.CylinderGeometry(sr, sr, 0.7, 48, 1, true), matStepRiser, sx, top - 0.352, sz);

    // Bench sweep; angles run from +X towards +Z.
    const mid = 2.7, half = 1.15;
    const arc = (r0, r1, h, y, mat, spread = half) => {
      const shape = new THREE.Shape();
      shape.absarc(0, 0, r1, mid - spread, mid + spread, false);
      shape.absarc(0, 0, r0, mid + spread, mid - spread, true);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 32 });
      add(geo.rotateX(Math.PI / 2), mat, sx, top + y, sz);
    };
    arc(1.22, 1.48, 0.38, 0.38, matStepRiser, half - 0.08);
    for (let k = 0; k < 4; k++) arc(1.10 + k * 0.115, 1.205 + k * 0.115, 0.04, 0.42, matTimber);
    for (const y of [0.66, 0.80]) arc(1.555, 1.585, 0.10, y, matTimber);
    for (let k = 0; k < 6; k++) {
      const a = mid - half + 0.10 + k * (2 * half - 0.20) / 5;
      add(new THREE.BoxGeometry(0.04, 0.46, 0.04), matFence, sx + Math.cos(a) * 1.61, top + 0.58, sz + Math.sin(a) * 1.61);
    }
    // Low planting behind the bench.
    const ring = (n, r, scale, offset) => Array.from({ length: n }, (_, i) => {
      const a = mid - 1.35 + (i + offset) * 2.7 / n, d = r + (rng() - 0.5) * 0.25;
      return [sx + Math.cos(a) * d, sz + Math.sin(a) * d, scale];
    });
    plant(bronzeProto, matLomandra, ring(9, sr + 0.36, 1.0, 0.2));
    plant(shrubProto, matCushionSilver, ring(7, sr + 0.55, 0.85, 0.6));
    plant(shrubProto, matPurpleFlower, ring(5, sr + 0.75, 0.80, 0.4));

    // b) Evergreen screen, about 1.7m, inside the fence between the living windows and the neighbour's access.
    const screens = [[], []];
    for (let i = 0; i < 10; i++) {
      const [x, z] = boundaryPoint(3, 0.05 + i * 0.038, 0.72 + (i % 2) * 0.12);
      for (const [lift, scale] of [[0, 1.75], [0.42, 1.65], [0.85, 1.45]]) {
        screens[i % 3 === 1 ? 1 : 0].push([x, z, scale, lift]);
      }
    }
    plant(shrubProto, matNativeSage, screens[0]);
    plant(shrubProto, matDarkRosemary, screens[1]);

    // c) small Japanese maple, under 3m tall and 7m from the house, clear of the easement and future-building area.
    const maple = { x: 3.4, z: 7.4 };
    const leaf = document.createElement('canvas');
    leaf.width = leaf.height = 256;
    const c = leaf.getContext('2d');
    const lr = seededRand(77);
    for (let i = 0; i < 46; i++) {
      c.save();
      c.translate(24 + lr() * 208, 24 + lr() * 208);
      c.rotate(lr() * Math.PI * 2);
      const v = 170 + Math.floor(lr() * 85);
      c.fillStyle = `rgb(${v},${v},${v})`;
      for (let lobe = -2; lobe <= 2; lobe++) {
        c.save();
        c.rotate(lobe * 0.62);
        c.beginPath();
        c.ellipse(0, -11, 3.6, 13 - Math.abs(lobe) * 1.8, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      c.restore();
    }
    const leafTex = new THREE.CanvasTexture(leaf);
    leafTex.colorSpace = THREE.SRGBColorSpace;
    const matMaple = makeSprigMat(leafTex);
    const canopy = addNativeTree(maple.x, maple.z, 2.3, 1.5, 611, matMaple, ideas);
    const bed = [];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      bed.push([maple.x + Math.cos(a) * (0.55 + rng() * 0.35), maple.z + Math.sin(a) * (0.55 + rng() * 0.35), 0.8]);
    }
    plant(fescueProto, matPoaBlue, bed);

    // Deciduous: green-red in summer, scarlet in autumn, bare in winter.
    const setSeason = (season) => {
      canopy.visible = season !== 'winter';
      matMaple.color.setHex(season === 'summer' ? 0x8a3a30 : 0xd2502a);
    };
    setSeason('equinox');

    // Showing the ideas also regrades the lawn at the seat and moves the fire there as a portable
    // bowl, off the sewer connection beneath the round paving.
    const ground = terrain.geometry.attributes.position;
    const natural = ground.array.slice();
    const bowlAt = fireBowl.position.clone(), lightAt = fireLight?.position.clone();
    const setVisible = (on) => {
      ideas.visible = on;
      oldFirepit.visible = !on;
      for (let i = 0; i < ground.count; i++) {
        const x = natural[i * 3], z = natural[i * 3 + 2];
        if (Math.hypot(x - sx, z - sz) > sr + 1.6) continue;
        ground.setY(i, on ? seatGround(x, z) - (Math.hypot(x - sx, z - sz) < sr ? 0.05 : 0) : natural[i * 3 + 1]);
      }
      ground.needsUpdate = true;
      terrain.geometry.computeVertexNormals();
      const fx = sx + 0.25, fz = sz - 0.12;
      if (on) fireBowl.position.set(fx, top, fz); else fireBowl.position.copy(bowlAt);
      fireBowl.scale.setScalar(on ? 0.8 : 1);
      if (fireLight) {
        if (on) fireLight.position.set(fx, top + 0.45, fz); else fireLight.position.copy(lightAt);
      }
    };
    group.userData.gardenIdeas = { group: ideas, setVisible, setSeason };
  }

  return group;
}
