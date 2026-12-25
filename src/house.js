import { sofaFinishes, fabric, mediaWall, palkaWash } from './living.js';
import { powderVanity } from './powder.js';
import { concealedStripWash, furnishPantry, shelfHeights, shelfThickness } from './pantry.js';
import { driftVanity, ensuiteTextiles, ceramicWC } from './ensuite.js';
import { furnishOffice } from './office.js';
import { mineralFinishes, mapPlaster } from './plaster.js';
import { addBedding } from './bedding.js';
import { addCeilingCurtain } from './curtain.js';
import { addBarStools, addDiningClock, addPeninsula, furnishDining, styleKitchen, wovenMaterial } from './kitchen.js';
import { addEntryJoinery } from './entryFinishes.js';
import * as THREE from 'three';
import { makeSign } from './sign.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { terrainHeight, mainRoofY, mainWallTopY, garageRoofY } from './terrain.js';

/**
 * Builds 6 Highview Court, Riverside faithful to PD26221 (Rev03) drawings — Round 3 Polish:
 * - Zero geometry leaks: interior walls & raked ceiling strictly contained inside roof envelope
 * - Crisp Colorbond Custom Orb Monument corrugations visible even from drone height + ridge cap
 * - Warm 2700K golden-hour interior glow visible through every window (including W1!) + Fresnel sky reflections
 * - Clean recessed entry portico with no floating lintel bar
 */
// Ensuite highlight window W7, bottom of the opening in world y (floor is y 0.06)
const W7_SILL = 1.65;

export function buildHouse(textures, lighting) {
  const group = new THREE.Group();
  group.name = 'House_6_Highview_Court';

  // Dedicated Roof & Ceiling sub-group so "No Roof" dollhouse mode can hide roof + ceilings cleanly!
  const roofGroup = new THREE.Group();
  roofGroup.name = 'Roof_And_Ceilings';
  group.add(roofGroup);
  group.userData.roofGroup = roofGroup;

  // Track movable doors (Entry Door 1, Garage roller door, Door 2 CSD, Doors 3-13) for Walk-In mode!
  const movableDoors = [];
  const garageDoorGroup = new THREE.Group();
  garageDoorGroup.name = 'Garage_Panel_Lift_Door';
  group.add(garageDoorGroup);
  let door2Leaf = null;
  let door1Pivot = null;
  let door13Leaf = null;

  function setDoorsOpen(open, view = null) {
    // 1. Garage 5.1m panel-lift door rolls up open under ceiling
    garageDoorGroup.visible = !open;
    // 2. Entry Door 1 hinged on EAST jamb, swings 88° inward (+Z) against the indoor timber SCREEN!
    if (door1Pivot) door1Pivot.rotation.y = open ? 1.52 : 0;
    // 3. Garage SW external Door 13 opens
    if (door13Leaf) door13Leaf.visible = !open;
    // 4. Door 2 (Hallway CSD) retracts fully into cavity
    if (door2Leaf) door2Leaf.visible = !open;
    // 5. All internal swinging doors open wide (~85°)
    for (const d of movableDoors) {
      d.group.rotation.y = open || (view && d.view === view) ? d.openRot : d.defaultRot;
    }
  }
  group.userData.setDoorsOpen = setDoorsOpen;

  // Opening sashes per the elevations (sheets 08/09) and window schedule (sheet 06).
  const windowSashes = [], windowSigns = [], windowBlinds = [];
  group.userData.windows = {
    open: false,
    swing: [], // tilt-and-turn windows ('W2', 'W3') that swing in from the side instead of tilting
    setOpen(open, swing = []) {
      this.open = open;
      this.swing = open ? swing : [];
      for (const move of windowSashes) move(open, this.swing);
      for (const sign of windowSigns) sign.visible = open;
      for (const blind of windowBlinds) blind.visible = !open;
    },
  };

  // 1. James Hardie Scyon Axon 133 (133mm vertical grooved fibre-cement, Dark Grey/Charcoal — NW & SE walls per PD26221-08/09)
  const matCharcoal = new THREE.MeshStandardMaterial({
    name: 'pbr_axon133',
    map: textures.fcCharcoal.map,
    bumpMap: textures.fcCharcoal.bumpMap,
    bumpScale: 0.026,
    roughness: 0.78,
    metalness: 0.05,
  });

  // 2. James Hardie Scyon EasyLap (1200mm wide smooth shiplap panels — Garage NE wall)
  const matMidGrey = new THREE.MeshStandardMaterial({
    name: 'pbr_easylap_mid',
    map: textures.fcMidGrey.map,
    bumpMap: textures.fcMidGrey.bumpMap,
    bumpScale: 0.016,
    roughness: 0.84,
    metalness: 0.03,
  });

  // 2b. James Hardie Scyon EasyLap Dark Grey/Charcoal (SW elevation & Garage NW wall per PD26221-08/09)
  const matEasyLapDark = new THREE.MeshStandardMaterial({
    name: 'pbr_easylap_dark',
    color: 0x3b3e42,
    map: textures.fcMidGrey.map,
    bumpMap: textures.fcMidGrey.bumpMap,
    bumpScale: 0.016,
    roughness: 0.82,
    metalness: 0.04,
  });

  // 3. Weathertex Weathergroove Natural 75 (75mm vertical grooved pressed-hardwood, Dark Grey/Charcoal — NE front & entry per PD26221-08)
  const matTaupeWG = new THREE.MeshStandardMaterial({
    name: 'pbr_wg75',
    map: textures.wgTaupe.map,
    bumpMap: textures.wgTaupe.bumpMap,
    bumpScale: 0.032,
    roughness: 0.76,
    metalness: 0.03,
  });

  // Crisp Colorbond Custom Orb Monument corrugated roof catching golden-hour specular sheen!
  const matRoof = new THREE.MeshStandardMaterial({
    map: textures.roof.map,
    bumpMap: textures.roof.bumpMap,
    bumpScale: 0.075,
    roughness: 0.36,
    metalness: 0.52,
  });

  const matFascia = new THREE.MeshStandardMaterial({
    color: 0x22252a,
    roughness: 0.52,
    metalness: 0.30,
  });

  const matSoffit = new THREE.MeshStandardMaterial({
    color: 0x24272c,
    roughness: 0.88,
    metalness: 0.08,
  });

  const matTimber = new THREE.MeshStandardMaterial({
    map: textures.timber.map,
    bumpMap: textures.timber.bumpMap,
    bumpScale: 0.02,
    roughness: 0.62,
    metalness: 0.02,
  });

  const matTimberV = new THREE.MeshStandardMaterial({
    map: textures.timberVertical.map,
    bumpMap: textures.timberVertical.bumpMap,
    bumpScale: 0.022,
    roughness: 0.58,
    metalness: 0.02,
  });

  const matFrame = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.32,
    metalness: 0.70,
  });

  // Crisp reflective architectural double-glazing (Fresnel sky reflections + warm interior depth)
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0x40504e,
    roughness: 0.055,
    metalness: 0,
    transparent: true,
    opacity: 0.23,
    ior: 1.52,
    envMapIntensity: 1.0,
    side: THREE.DoubleSide,
  });

  // Subtle folded Colorbond Monument flashing / gutter / downpipe material (low-sheen powder coat)
  const matFlashing = new THREE.MeshStandardMaterial({
    color: 0x1e2126,
    roughness: 0.44,
    metalness: 0.42,
  });

  // Warm linen interior roller blind fabric (subtle architectural softness behind glazing)
  const matBlindFabric = new THREE.MeshStandardMaterial({
    color: 0xd8d1c5,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const matPlinth = new THREE.MeshStandardMaterial({
    map: textures.besserBlock.map,
    bumpMap: textures.besserBlock.bumpMap,
    bumpScale: 0.032,
    color: 0xe6e2da,
    roughness: 0.90,
  });

  const matConcreteBench = new THREE.MeshStandardMaterial({
    map: textures.concrete.map,
    bumpMap: textures.concrete.bumpMap,
    bumpScale: 0.015,
    color: 0xc8c3ba,
    roughness: 0.85,
  });

  const { wall: matInteriorWall, ceiling: matInteriorCeiling } = mineralFinishes();

  // Realistic wide-plank honey-blonde Tasmanian Oak floor texture (staggered joints, organic grain & knots matching Option A!)
  const { lightOakTex, lightOakBump } = (() => {
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = size;
    b.height = size;
    const bctx = b.getContext('2d');
    bctx.fillStyle = '#888888';
    bctx.fillRect(0, 0, size, size);

    // Seeded deterministic PRNG for rich natural board variation
    let seed = 7331;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    const plankCount = 10;
    const ph = size / plankCount;
    // Authentic Tasmanian Oak honey-blonde palette (warm wheat, golden honey & soft amber boards)
    const palette = [
      [218, 180, 130], [206, 165, 114], [225, 190, 144], [198, 155, 104],
      [213, 174, 124], [202, 160, 108], [222, 186, 138], [209, 168, 118],
    ];

    for (let row = 0; row < plankCount; row++) {
      const y0 = row * ph;
      // Staggered butt joint per row (2 boards across tile width)
      const splitX = Math.floor((0.18 + ((row * 0.37) % 0.68)) * size);
      const segs = [[0, splitX], [splitX, size]];

      for (const [x0, x1] of segs) {
        const sw = x1 - x0;
        const base = palette[Math.floor(rnd() * palette.length)];
        const v = Math.floor((rnd() - 0.5) * 14);
        const r = Math.min(255, Math.max(0, base[0] + v));
        const g = Math.min(255, Math.max(0, base[1] + v));
        const bl = Math.min(255, Math.max(0, base[2] + v));

        // Gentle longitudinal tone gradient across each plank
        const grad = ctx.createLinearGradient(x0, y0, x1, y0);
        grad.addColorStop(0, `rgb(${r},${g},${bl})`);
        grad.addColorStop(0.5, `rgb(${Math.min(255, r + 6)},${Math.min(255, g + 5)},${Math.min(255, bl + 3)})`);
        grad.addColorStop(1, `rgb(${Math.max(0, r - 5)},${Math.max(0, g - 5)},${Math.max(0, bl - 4)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x0, y0, sw, ph);

        // Organic wavy woodgrain fibers clipped to this plank
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, y0 + 1, sw, ph - 2);
        ctx.clip();

        const waveFreq = 0.006 + rnd() * 0.008;
        const wavePhase = rnd() * Math.PI * 2;
        const waveAmp = 2.0 + rnd() * 4.5;
        for (let k = 0; k < 22; k++) {
          const gy = y0 + (k / 22) * ph + (rnd() - 0.5) * 3;
          const dark = rnd() > 0.35;
          ctx.strokeStyle = dark
            ? `rgba(128, 86, 46, ${(0.06 + rnd() * 0.11).toFixed(3)})`
            : `rgba(245, 224, 188, ${(0.06 + rnd() * 0.08).toFixed(3)})`;
          ctx.lineWidth = 0.8 + rnd() * 1.8;
          ctx.beginPath();
          for (let px = x0; px <= x1; px += 16) {
            const dy = Math.sin(px * waveFreq + wavePhase + k * 0.35) * waveAmp;
            if (px === x0) ctx.moveTo(px, gy + dy);
            else ctx.lineTo(px, gy + dy);
          }
          ctx.stroke();
        }

        // Occasional subtle natural oak pin-knot (1 per ~2 boards)
        if (rnd() > 0.45 && sw > 160) {
          const kx = x0 + 40 + rnd() * (sw - 80);
          const ky = y0 + 18 + rnd() * (ph - 36);
          const krx = 7 + rnd() * 8;
          const kry = 3.5 + rnd() * 3.5;
          const kGrad = ctx.createRadialGradient(kx, ky, 1, kx, ky, krx);
          kGrad.addColorStop(0, 'rgba(92, 58, 28, 0.55)');
          kGrad.addColorStop(0.55, 'rgba(130, 86, 44, 0.28)');
          kGrad.addColorStop(1, 'rgba(160, 114, 66, 0.0)');
          ctx.fillStyle = kGrad;
          ctx.beginPath();
          ctx.ellipse(kx, ky, krx, kry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Crisp plank horizontal bevel seam (colour + bump)
      ctx.fillStyle = 'rgba(92, 62, 34, 0.30)';
      ctx.fillRect(0, y0, size, 1.8);
      ctx.fillStyle = 'rgba(255, 238, 210, 0.14)';
      ctx.fillRect(0, y0 + 1.8, size, 1.2);
      bctx.fillStyle = '#383838';
      bctx.fillRect(0, y0, size, 2.2);

      // Vertical butt-joint seam
      ctx.fillStyle = 'rgba(92, 62, 34, 0.28)';
      ctx.fillRect(splitX, y0, 1.8, ph);
      bctx.fillStyle = '#404040';
      bctx.fillRect(splitX, y0, 2.0, ph);
    }

    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 3);
    t.anisotropy = 8;
    t.colorSpace = THREE.SRGBColorSpace;

    const tb = new THREE.CanvasTexture(b);
    tb.wrapS = THREE.RepeatWrapping;
    tb.wrapT = THREE.RepeatWrapping;
    tb.repeat.set(5, 3);
    tb.anisotropy = 8;
    return { lightOakTex: t, lightOakBump: tb };
  })();

  const matWarmOak = new THREE.MeshStandardMaterial({
    map: lightOakTex,
    bumpMap: lightOakBump,
    bumpScale: 0.008,
    color: 0xffffff,
    emissive: 0x3a2a18,
    emissiveIntensity: 0.16,
    roughness: 0.32,
    metalness: 0.04,
  });

  // Terra Mater 7169 Northern Blackbutt Resiplank Rigidcore (1820x180mm planks)
  const matBlackbuttFloor = (() => {
    const tex = new THREE.TextureLoader().load('./textures/northern_blackbutt.jpg', () => {
      window.__HIGHVIEW?.renderNow?.();
    });
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 9);
    tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      // Use the same grain and joints for both maps.
      bumpMap: tex,
      bumpScale: 0.002,
      color: 0xe9cdb1,
      roughness: 0.53,
      metalness: 0.02,
    });
  })();

  // Soft plush warm-beige wool carpet texture (fine organic pile — warm oatmeal beige, no grey cast!)
  const warmCarpetTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e4cfa9';
    ctx.fillRect(0, 0, 256, 256);
    // Fine organic soft wool-pile grain (1-2px micro-tufts + gentle weave)
    let s = 4219;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 18000; i++) {
      const x = Math.floor(rnd() * 256);
      const y = Math.floor(rnd() * 256);
      const r = rnd();
      ctx.fillStyle =
        r > 0.65 ? 'rgba(247, 234, 208, 0.36)' :
        r > 0.30 ? 'rgba(205, 179, 138, 0.30)' :
                   'rgba(176, 148, 108, 0.24)';
      ctx.fillRect(x, y, 2, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const matCarpet = new THREE.MeshStandardMaterial({
    map: warmCarpetTex,
    color: 0xf6ead6,
    emissive: 0x3b2f1e,
    emissiveIntensity: 0.24,
    roughness: 0.98,
  });

  // Large-format warm limestone / travertine-look matte porcelain tiles for Ensuite, Main Bath, PWDR & Utility
  // Soft off-white limestone porcelain (ref: Talavera White) — bone/greige, not yellow,
  // with gentle cloudy variation, faint veining and fine low-contrast grout.
  // One canvas = 1.2m x 1.2m (world-UV mapped): cols x rows tiles per canvas.
  const makeStoneTile = (cols, rows, seed0) => {
    const size = 512, sx = size / cols, sy = size / rows;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const b = document.createElement('canvas');
    b.width = b.height = size;
    const bctx = b.getContext('2d');
    let seed = seed0;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    bctx.fillStyle = '#9a9a9a';
    bctx.fillRect(0, 0, size, size);
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const x0 = tx * sx, y0 = ty * sy;
        const v = Math.round(rnd() * 8 - 4);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, y0, sx, sy);
        ctx.clip();
        ctx.fillStyle = `rgb(${225 + v},${219 + v},${208 + v})`;
        ctx.fillRect(x0, y0, sx, sy);
        // Large soft clouds: lighter chalky and greige patches
        for (let i = 0; i < 9; i++) {
          const cx = x0 + rnd() * sx, cy = y0 + rnd() * sy, r = 30 + rnd() * 90;
          const light = rnd() > 0.45;
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
          // Fade to the SAME colour at alpha 0 — fading to rgba(0,0,0,0) drags the
          // gradient through grey and left charcoal-looking smudges.
          const rgb = light ? '240,236,228' : '206,199,188';
          g.addColorStop(0, `rgba(${rgb},${light ? 0.5 : 0.28})`);
          g.addColorStop(1, `rgba(${rgb},0)`);
          ctx.fillStyle = g;
          ctx.fillRect(x0, y0, sx, sy);
        }
        // Faint veining
        for (let i = 0; i < 3; i++) {
          ctx.strokeStyle = `rgba(200,193,182,${0.12 + rnd() * 0.12})`;
          ctx.lineWidth = 0.6 + rnd() * 0.8;
          ctx.beginPath();
          ctx.moveTo(x0 + rnd() * sx, y0);
          ctx.bezierCurveTo(x0 + rnd() * sx, y0 + sy * 0.33, x0 + rnd() * sx, y0 + sy * 0.66, x0 + rnd() * sx, y0 + sy);
          ctx.stroke();
        }
        // Fine fossil speckle
        for (let i = 0; i < 120; i++) {
          ctx.fillStyle = `rgba(190,182,170,${0.10 + rnd() * 0.12})`;
          ctx.fillRect(x0 + rnd() * sx, y0 + rnd() * sy, 1, 1);
        }
        ctx.restore();
      }
    }
    // Fine, low-contrast grout (drawn on tile edges so it wraps seamlessly)
    ctx.fillStyle = '#cdc5b8';
    bctx.fillStyle = '#5a5a5a';
    for (let i = 0; i <= cols; i++) {
      const px = i * sx;
      ctx.fillRect(px - 0.6, 0, 1.2, size);
      bctx.fillRect(px - 1, 0, 2, size);
    }
    for (let j = 0; j <= rows; j++) {
      const py = j * sy;
      ctx.fillRect(0, py - 0.6, size, 1.2);
      bctx.fillRect(0, py - 1, size, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.colorSpace = THREE.SRGBColorSpace;
    const tb = new THREE.CanvasTexture(b);
    tb.wrapS = tb.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({
      map: t, bumpMap: tb, bumpScale: 0.002, roughness: 0.7, metalness: 0.0,
      envMapIntensity: 0.25, // honed finish: keep the blue sky environment out of the tile
      // Small neutral-warm self-fill counters the blue hemisphere light in these windowless
      // rooms evenly (no hot spots), matching how the original wet-tile material was lit.
      emissive: 0x2a2620, emissiveIntensity: 0.22,
    });
  };
  const matWetTile = makeStoneTile(2, 2, 4242);      // floors: 600 x 600
  const matWetWallTile = makeStoneTile(2, 2, 977);   // walls: 600 x 600 (all wet-area tiles 600x600)

  // Interior materials: take the blue hemisphere "sky" fill as a
  // warm-neutral ambient of the same brightness, so up-facing surfaces (floors, basins,
  // bench tops) don't turn blue. Only these materials are patched; exterior is untouched.
  const warmSkyFill = (mat, tint = '1.0, 0.94, 0.86') => {
    const hemiLine = 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );';
    // Same treatment for the sky environment map (scene.environment), which is the main
    // source of the blue: diffuse IBL and reflections become warm-neutral, same brightness.
    const warm = (e) => `( vec3( dot( ${e}, vec3( 0.299, 0.587, 0.114 ) ) ) * vec3( ${tint} ) )`;
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_fragment_begin>',
          THREE.ShaderChunk.lights_fragment_begin.replace(hemiLine,
            '{ vec3 hIrr = getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );' +
            ` irradiance += ${warm('hIrr')}; }`))
        .replace('#include <lights_fragment_maps>',
          THREE.ShaderChunk.lights_fragment_maps
            .replace('iblIrradiance += getIBLIrradiance( geometryNormal );',
              `{ vec3 iIrr = getIBLIrradiance( geometryNormal ); iblIrradiance += ${warm('iIrr')}; }`)
            .replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );',
              `{ vec3 iRad = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ); radiance += ${warm('iRad')}; }`));
    };
    mat.customProgramCacheKey = () => 'warmSkyFill|' + tint;
    return mat;
  };
  warmSkyFill(matWetTile);
  warmSkyFill(matWetWallTile);

  // The plaster is enclosed too: open sky light turned the walls grey-green by day.
  const plasterFill = '1.0, 0.97, 0.93'; // gentler, the pigment is already warm
  warmSkyFill(matInteriorWall, plasterFill);

  // Shared by the flat and raked ceilings. Approximate diffuse bounce from the
  // plaster walls to offset the dark ground colour on downward-facing surfaces.
  warmSkyFill(matInteriorCeiling);
  matInteriorCeiling.emissiveMap = matInteriorCeiling.map;
  matInteriorCeiling.emissive.setHex(0xfff6ef);
  matInteriorCeiling.emissiveIntensity = 0.42;
  lighting?.onMoodChange(mood => {
    matInteriorCeiling.emissiveIntensity = mood === 'dusk' ? 0.29 : mood === 'midday' ? 0.47 : 0.42;
  });

  const matGarageDoor = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.45,
    metalness: 0.32,
  });

  const matWarmLED = new THREE.MeshStandardMaterial({
    color: 0xffc675,
    emissive: 0xffc58f,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  function addBox(w, h, d, x, y, z, mat, cast = true, receive = true, parent = group) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  }

  function addExtrudedWall(shape, depth, mat, pos, rotY = 0, interiorSide = null) {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    const posAttr = geo.attributes.position;
    const uvAttr = geo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      uvAttr.setXY(i, posAttr.getX(i) * 0.22, posAttr.getY(i) * 0.22);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Use the shared interior plaster on the inside face, following window and door openings.
    if (interiorSide === 'front' || interiorSide === 'back') {
      const iGeo = new THREE.ShapeGeometry(shape);
      const iMat = warmSkyFill(matInteriorWall.clone(), plasterFill); // clone() drops the shader patch
      iMat.side = THREE.DoubleSide;
      const iMesh = new THREE.Mesh(iGeo, iMat);
      iMesh.position.set(pos[0], pos[1], pos[2]);
      iMesh.rotation.y = rotY;
      // Offset 4mm proud of the inner face in local Z
      const localZ = interiorSide === 'front' ? depth + 0.004 : -0.004;
      iMesh.translateZ(localZ);
      iMesh.receiveShadow = true;
      group.add(iMesh);
    }
    return mesh;
  }

  function addWindowFrame(x, y, z, w, h, rotY = 0, rakedSlope = 0, mullions = 0, horizTransomRatio = 0, opening = {}) {
    // opening.type: 'awning' (hinged at the top, bottom pushes out), 'tilt' (hinged at the bottom, top
    // comes in) or 'slide' (left leaf runs behind the right); .pane says which side of the bar opens
    // (none: the whole window). .turn: it can also swing in, hinged on
    // this side ('left' or 'right') as seen from inside.
    // .sign: [title, detail]. Local +z is outdoors.
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    const ft = 0.06;
    const fd = 0.20;
    const hLeft = h;
    const hRight = h + w * rakedSlope;

    const sill = new THREE.Mesh(new THREE.BoxGeometry(w, ft, fd), matFrame);
    sill.position.set(w / 2, ft / 2, 0);
    wg.add(sill);

    const lj = new THREE.Mesh(new THREE.BoxGeometry(ft, hLeft, fd), matFrame);
    lj.position.set(ft / 2, hLeft / 2, 0);
    wg.add(lj);

    const rj = new THREE.Mesh(new THREE.BoxGeometry(ft, hRight, fd), matFrame);
    rj.position.set(w - ft / 2, hRight / 2, 0);
    wg.add(rj);

    const headLen = Math.hypot(w, hRight - hLeft);
    const headAng = Math.atan2(hRight - hLeft, w);
    const head = new THREE.Mesh(new THREE.BoxGeometry(headLen, ft, fd), matFrame);
    head.position.set(w / 2, (hLeft + hRight) / 2 - ft / 2, 0);
    head.rotation.z = headAng;
    wg.add(head);

    for (let i = 1; i <= mullions; i++) {
      const mx = (w * i) / (mullions + 1);
      const mh = hLeft + mx * rakedSlope;
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.05, mh, fd * 0.85), matFrame);
      mul.position.set(mx, mh / 2, 0);
      wg.add(mul);
    }

    if (horizTransomRatio > 0) {
      const ty = h * horizTransomRatio;
      const tBar = new THREE.Mesh(new THREE.BoxGeometry(w - ft * 2, 0.048, fd * 0.88), matFrame);
      tBar.position.set(w / 2, ty, 0);
      wg.add(tBar);
    }

    const { type, pane, sign, turn } = opening;
    const barY = h * horizTransomRatio;
    let sash = null;
    // Fixed glass covers whatever the sash does not.
    const gx = type === 'slide' ? w / 2 : ft;
    const gy = pane === 'lower' ? barY : ft;
    if (type) {
      const x0 = ft, x1 = type === 'slide' ? w / 2 + 0.025 : w - ft;
      const y0 = pane === 'upper' ? barY + 0.024 : ft, y1 = pane === 'lower' ? barY - 0.024 : h - ft;
      const sw = x1 - x0, sh = y1 - y0, r = 0.05;
      sash = new THREE.Group();
      const hingeY = type === 'awning' ? y1 : y0;
      sash.position.set(x0, hingeY, type === 'slide' ? -0.062 : 0.02);
      const base = y0 - hingeY;
      const rail = (rw, rh, rx, ry) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 0.05), matFrame);
        m.position.set(rx, base + ry, 0);
        m.castShadow = true;
        sash.add(m);
      };
      rail(sw, r, sw / 2, r / 2);
      rail(sw, r, sw / 2, sh - r / 2);
      rail(r, sh - 2 * r, r / 2, sh / 2);
      rail(r, sh - 2 * r, sw - r / 2, sh / 2);
      const pane2 = new THREE.Mesh(new THREE.PlaneGeometry(sw - 2 * r, sh - 2 * r), matGlass);
      pane2.position.set(sw / 2, base + sh / 2, 0);
      sash.add(pane2);
      wg.add(sash);
      windowSashes.push((open, swing) => {
        if (turn) {
          // Turn about the inner edge of the hinge stile, so the leaf clears the jamb.
          const right = turn === 'right', turned = open && swing.includes(sign[0]);
          const a = turned ? THREE.MathUtils.degToRad(right ? 85 : -85) : 0, cos = Math.cos(a), sin = Math.sin(a);
          sash.rotation.y = a;
          sash.position.x = (right ? x0 : x1 - sw * cos) + 0.025 * sin;
          sash.position.z = -0.005 + (right ? 0 : sw * sin) + 0.025 * cos;
          if (a) { sash.rotation.x = 0; return; }
        }
        if (type === 'slide') sash.position.x = x0 + (open ? w / 2 - ft - 0.025 : 0);
        else sash.rotation.x = open ? -THREE.MathUtils.degToRad(type === 'awning' ? 30 : 8) : 0;
      });
    }
    if (sign) {
      const width = Math.min(1.15, Math.max(0.86, w * 0.7));
      const sy = rakedSlope ? -0.20 : hRight + 0.07 + width / 8;
      for (const side of [1, -1]) {
        const label = makeSign(...sign, width);
        label.position.set(w / 2, sy, side * 0.16);
        label.rotation.y = side > 0 ? 0 : Math.PI;
        label.visible = false;
        windowSigns.push(label);
        wg.add(label);
      }
    }

    const gShape = new THREE.Shape();
    gShape.moveTo(gx, gy);
    gShape.lineTo(w - ft, gy);
    gShape.lineTo(w - ft, pane === 'upper' ? barY : hRight - ft);
    gShape.lineTo(gx, pane === 'upper' ? barY : hLeft - ft);
    gShape.closePath();
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(gShape), matGlass);
    glass.position.z = -0.025;
    if (type !== 'tilt' || pane) wg.add(glass); // a full-height sash has its own glass

    // Exterior folded Colorbond sill flashing with drip lip (projects 28mm proud to cast crisp shadow!)
    const sillFlash = new THREE.Mesh(new RoundedBoxGeometry(w + 0.036, 0.018, fd + 0.056, 2, 0.004), matFlashing);
    sillFlash.position.set(w / 2, -0.005, 0.008);
    sillFlash.castShadow = true;
    sillFlash.receiveShadow = true;
    wg.add(sillFlash);

    // Exterior head flashing with drip lip following raked or level head
    const headFlash = new THREE.Mesh(new RoundedBoxGeometry(headLen + 0.04, 0.022, fd + 0.048, 2, 0.004), matFlashing);
    headFlash.position.set(w / 2, (hLeft + hRight) / 2 + 0.006, 0.006);
    headFlash.rotation.z = headAng;
    headFlash.castShadow = true;
    headFlash.receiveShadow = true;
    wg.add(headFlash);

    // Subtle interior linen roller blind (rolled neatly at top ~14% on standard rectangular windows)
    if (Math.abs(rakedSlope) < 0.01 && h >= 1.15 && w >= 0.85) {
      const blindDrop = Math.min(0.24, h * 0.14);
      const blind = new THREE.Mesh(new THREE.PlaneGeometry(w - ft * 2.2, blindDrop), matBlindFabric);
      blind.position.set(w / 2, h - ft - blindDrop / 2, -0.062);
      const blindParent = type === 'tilt' ? sash : wg; // a tilting sash carries its own blind
      blindParent.add(blind);
      const bRail = new THREE.Mesh(new THREE.BoxGeometry(w - ft * 2.1, 0.016, 0.014), matFrame);
      bRail.position.set(w / 2, h - ft - blindDrop, -0.062);
      blindParent.add(bRail);
      windowBlinds.push(blind, bRail); // hidden while the windows are open (owner)
      if (blindParent === sash) for (const m of [blind, bRail]) m.position.sub(sash.position);
    }

    group.add(wg);
    return glass;
  }

  // 1. Subfloor footings, retaining walls (RW1/RW2/RW3), masonry skirt & piers are now built in subfloor.js (R26397-01)!

  // 2. NE Front Raked-Window Wall (x = 19.78..20.0)
  {
    const wallLen = 6.68;
    const slope = Math.tan((10.0 * Math.PI) / 180);
    const y0 = mainWallTopY(0.0);
    const y1 = mainWallTopY(-wallLen);

    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(wallLen, 0);
    s.lineTo(wallLen, y1);
    s.lineTo(0, y0);
    s.closePath();

    // Exact 3 raked-top windows per PD26221-06 Rev04 Custom Window Callout (910x2061, 910x2349, 2480x1378, 725mm gaps).
    // Note: 2061, 2349, and 1378 are the OVERALL (tall/right-side) heights on the plan, so left-edge height is
    // hMax - w * tan(10°). All 3 window heads then lie on one exact continuous 10.0° line!
    const neWindows = [
      { u: 0.725, w: 0.91, sill: 0.40, h: 2.061 - 0.91 * slope, mullions: 0 },                                  // Left raked window (910W x 2061H max)
      { u: 0.725 + 0.91 + 0.725, w: 0.91, sill: 0.40, h: 2.349 - 0.91 * slope, mullions: 0 },                   // Center raked window (910W x 2349H max)
      { u: 0.725 + 0.91 + 0.725 + 0.91 + 0.725, w: 2.48, sill: 1.935, h: 1.378 - 2.48 * slope, mullions: 0 },   // Wide raked highlight (2480W x 1378H max)
    ];

    for (const win of neWindows) {
      const hole = new THREE.Path();
      const hR = win.h + win.w * slope;
      hole.moveTo(win.u, win.sill);
      hole.lineTo(win.u + win.w, win.sill);
      hole.lineTo(win.u + win.w, win.sill + hR);
      hole.lineTo(win.u, win.sill + win.h);
      hole.closePath();
      s.holes.push(hole);

      addWindowFrame(19.90, win.sill, -win.u, win.w, win.h, Math.PI / 2, slope, win.mullions, 0, { sign: ['Front window', 'no opening on plans'] });
    }

    // NE Front Raked-Window Wall -> Weathertex Weathergroove Natural 75 (per PD26221-08 North-Eastern Elevation!)
    const neWall = addExtrudedWall(s, 0.22, matTaupeWG, [19.78, 0, 0], Math.PI / 2, 'back');
    // Only the front face is timber. The 220mm wall ends sit in the dark side elevations, so clad
    // them in charcoal with the board grooves carried through from the adjoining walls.
    neWall.material = [matTaupeWG, matCharcoal];
    {
      const { position, normal, uv } = neWall.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(normal.getX(i)) > 0.9) uv.setX(i, (19.78 + position.getZ(i)) * 0.22);
      }
    }
    addBox(0.05, y1 + 0.06, 0.05, 20.005, y1 / 2, -6.685, matFascia);
    addBox(0.05, y0 + 0.06, 0.05, 20.005, y0 / 2, 0.005, matFascia);

    // PD26221-05/17/19 Rev04 North/NE corner architectural feature fin (505mm wide x 320mm deep):
    // North-West face sits FLUSH (one straight line) with the Living NW wall at z = -6.68!
    addBox(0.505, y1 + 0.04, 0.32, 20.0 + 0.252, y1 / 2, -6.68 + 0.16, matCharcoal);
  }

  // 3. NW Entry Wall & PDF-Faithful Recessed Entry (PD26221-04 Floor Plan, PD26221-06 NE/NW Elevations & Uploaded Ref!)
  //    - Dark charcoal return walls framing the recessed entry alcove
  //    - W5 (610 x 1800 tall window w/ horizontal bar) facing NE toward the driveway approach
  //    - Vertical spotted-gum timber bars (SCREEN) standing right beside W5 on the outer corner, floor to soffit
  //    - Door 1 (1020 x 2100) tucked inside the recessed porch facing NW, sheltered behind the entry corner
  {
    const wLen = 4.02; // Living NW wall x = 15.76..19.78 at z = -6.68 (exterior face -6.68, interior -6.46)
    const h = mainWallTopY(-6.68);
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(wLen, 0);
    s.lineTo(wLen, h);
    s.lineTo(0, h);
    s.closePath();

    // W9 horizontal fixed window (2110mm x 500mm) centered over Living TV (x = 16.50..18.61)
    const w6 = new THREE.Path();
    w6.moveTo(0.74, 2.25);
    w6.lineTo(0.74 + 2.11, 2.25);
    w6.lineTo(0.74 + 2.11, 2.75);
    w6.lineTo(0.74, 2.75);
    w6.closePath();
    s.holes.push(w6);

    addExtrudedWall(s, 0.22, matCharcoal, [15.76, 0, -6.68], 0, 'front');
    addWindowFrame(15.76 + 0.74, 2.25, -6.58, 2.11, 0.50, 0, 0, 0, 0, { sign: ['W9', 'fixed'] });

    const hEntry = mainWallTopY(-6.40);
    const hOffice = mainWallTopY(-8.00);

    // 151.0° (29°) RAKED splay wall: exterior face meets (15.26,-6.40) and (15.76,-6.68) flush with zero corner step!
    {
      const pA = new THREE.Vector2(15.26, -6.40);
      const pB = new THREE.Vector2(15.76, -6.68);
      const len = pA.distanceTo(pB);
      const ang = Math.atan2(-(pB.y - pA.y), pB.x - pA.x);
      const bShape = new THREE.Shape();
      bShape.moveTo(0, 0);
      bShape.lineTo(len, 0);
      bShape.lineTo(len, h);
      bShape.lineTo(0, hEntry);
      bShape.closePath();
      addExtrudedWall(bShape, 0.22, matCharcoal, [pA.x, 0, pA.y], ang, 'front');
      // Clean interior plaster miter fillet at the 151° inner corner (x=15.26..15.37, z=-6.19)
      // Front face sits 2mm proud of the entry lining so the charcoal wall end cannot show through.
      addBox(0.12, hEntry, 0.066, 15.31, hEntry / 2, -6.207, matInteriorWall);
    }

    // Recessed inner entry wall (x = 13.18..15.26, 2083mm wide, exterior z = -6.40, interior z = -6.18) WITH REAL Door 1 cutout!
    {
      const eWall = new THREE.Shape();
      eWall.moveTo(0, 0);
      eWall.lineTo(2.08, 0);
      eWall.lineTo(2.08, hEntry);
      eWall.lineTo(0, hEntry);
      eWall.closePath();
      const d1Hole = new THREE.Path();
      d1Hole.moveTo(0.72, 0);
      d1Hole.lineTo(0.72 + 1.02, 0);
      d1Hole.lineTo(0.72 + 1.02, 2.12);
      d1Hole.lineTo(0.72, 2.12);
      d1Hole.closePath();
      eWall.holes.push(d1Hole);
      addExtrudedWall(eWall, 0.22, matCharcoal, [13.18, 0, -6.40], 0, 'front');
    }

    // Door 1 (1020mm x 2100mm external solid door — 700mm clear of west wall, hinged on EAST jamb x=14.90 beside SCREEN!)
    addBox(0.05, 2.14, 0.24, 13.90, 1.07, -6.29, matFrame);
    addBox(0.05, 2.14, 0.24, 14.92, 1.07, -6.29, matFrame);
    addBox(1.04, 0.05, 0.24, 14.41, 2.12, -6.29, matFrame);
    door1Pivot = new THREE.Group();
    door1Pivot.position.set(14.90, 0, -6.29);
    const matAnthraciteDoor = new THREE.MeshStandardMaterial({ color: 0x2b3336, roughness: 0.58, metalness: 0.04, envMapIntensity: 0.25 }); // Kömmerling Anthracite Grey (#2b3336)
    const d1Leaf = new THREE.Mesh(new RoundedBoxGeometry(0.96, 2.08, 0.06, 1, 0.003), matAnthraciteDoor);
    d1Leaf.position.set(-0.48, 1.04, 0);
    d1Leaf.castShadow = true;
    door1Pivot.add(d1Leaf);
    // Compact modern digital smart lock (matte-black body + dark keypad fascia + lever + LED dot) on both sides of Door 1
    const matSmartBody = new THREE.MeshStandardMaterial({ color: 0x1e2125, roughness: 0.35, metalness: 0.45 });
    const matSmartGlass = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.12, metalness: 0.25 });
    const matSmartLED = new THREE.MeshStandardMaterial({ color: 0x88d4ff, emissive: 0x4aa8ff, emissiveIntensity: 1.2 });
    const smartLock = new THREE.Group();
    smartLock.position.set(-0.84, 1.04, 0);
    for (const sz of [-1, 1]) {
      const body = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.26, 0.022, 2, 0.005), matSmartBody);
      body.position.set(0, 0, sz * 0.041);
      smartLock.add(body);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.16, 0.004), matSmartGlass);
      pad.position.set(0, 0.038, sz * 0.053);
      smartLock.add(pad);
      const lever = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.018, 0.036, 1, 0.003), matSmartBody);
      lever.position.set(0.035, -0.065, sz * 0.062);
      smartLock.add(lever);
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.003), matSmartLED);
      dot.position.set(0, 0.10, sz * 0.055);
      smartLock.add(dot);
    }
    door1Pivot.add(smartLock);
    group.add(door1Pivot);

    // Dark charcoal RAKED NE-facing step wall (x = 13.18, z = -6.29..-8.00) WITH REAL W8 cutout (610W x 1800H centered in exposed wall!)
    {
      const stepLen = 1.71;
      const stepWall = new THREE.Shape();
      stepWall.moveTo(0, 0);
      stepWall.lineTo(stepLen, 0);
      stepWall.lineTo(stepLen, hOffice);
      stepWall.lineTo(0, mainWallTopY(-6.29));
      stepWall.closePath();
      // W8 (610mm W x 1800mm H, sill 0.34m) centered dead-middle in exposed exterior wall (z = -6.90..-7.51)
      const w8Hole = new THREE.Path();
      w8Hole.moveTo(0.61, 0.34);
      w8Hole.lineTo(0.61 + 0.61, 0.34);
      w8Hole.lineTo(0.61 + 0.61, 0.34 + 1.80);
      w8Hole.lineTo(0.61, 0.34 + 1.80);
      w8Hole.closePath();
      stepWall.holes.push(w8Hole);
      addExtrudedWall(stepWall, 0.22, matCharcoal, [13.07, 0, -6.29], Math.PI / 2, 'back');
      addWindowFrame(13.18, 0.34, -6.90, 0.61, 1.80, Math.PI / 2, 0, 0, 0.37, { type: 'awning', pane: 'upper', sign: ['W8', 'bottom pushes out'] });
    }

    // Iconic Vertical Spotted-Gum Timber Bars (SCREEN) per PD26221-05 Floor Plan:
    // Extends straight out in +X along z = -7.96 all the way to the east/left jamb of Entry Door 1 (x = 13.32..14.92)!
    const barH = mainWallTopY(-7.96);
    for (let i = 0; i < 14; i++) {
      const bx = 13.32 + i * 0.123;
      addBox(0.055, barH, 0.075, bx, barH / 2, -7.96, matTimberV);
    }

    // Generous brushed-concrete entry porch & approach landing flush with FFL (y = 0.00):
    // Runs from Door 1 (z = -6.38) flush to the driveway edge (z = -8.22) and extends east past
    // the timber screen (x = 13.18..17.10) for a wide, comfortable level entry walkway!
    const entrySlab = new THREE.Mesh(new RoundedBoxGeometry(3.92, 0.30, 1.84, 2, 0.010), matConcreteBench);
    entrySlab.position.set(15.14, -0.15, -7.30);
    entrySlab.castShadow = true;
    entrySlab.receiveShadow = true;
    group.add(entrySlab);

    // Reusable Up/Down Cylindrical Architectural Pillar Light helper
    // (Matte-black wall plate + stand-off + Ø72mm x 240mm cylinder + top/bottom warm LED lenses + warm wall-wash)
    {
      const matPillarBody = new THREE.MeshStandardMaterial({
        color: 0x1d2024,
        roughness: 0.42,
        metalness: 0.55,
      });
      const matPillarLED = new THREE.MeshStandardMaterial({
        color: 0xfff3dc,
        emissive: 0xffa84c,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });
      lighting?.onMoodChange?.((mood) => {
        matPillarLED.emissiveIntensity = mood === 'dusk' ? 2.6 : mood === 'golden' ? 1.8 : 0.35;
      });

      // Local fixture projects toward -Z from (0, 0, 0); rotate around Y for other wall orientations:
      // rotY = 0 -> faces -Z (Entry Door 1); rotY = -Math.PI/2 -> faces +X (Garage Door)
      const addPillarLight = (name, x, y, z, rotY = 0) => {
        const pillar = new THREE.Group();
        pillar.name = name;
        pillar.position.set(x, y, z);
        pillar.rotation.y = rotY;

        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.11, 0.016), matPillarBody);
        plate.position.set(0, 0, -0.008);
        plate.castShadow = true;
        pillar.add(plate);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.036, 0.052), matPillarBody);
        arm.position.set(0, 0, -0.036);
        pillar.add(arm);

        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 24), matPillarBody);
        cyl.position.set(0, 0, -0.068);
        cyl.castShadow = true;
        pillar.add(cyl);

        for (const dy of [-0.121, 0.121]) {
          const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.008, 20), matPillarLED);
          lens.position.set(0, dy, -0.068);
          pillar.add(lens);
        }
        group.add(pillar);

        const lightOffset = new THREE.Vector3(0, 0, -0.16).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        lighting?.addWarmLight([x + lightOffset.x, y, z + lightOffset.z], 1.25, 5.5, 0xffc58f);
      };

      // 2x Pillar Lights flanking Entry Door 1 at 1800mm AFFL (y = 1.80, wall face z = -6.40)
      addPillarLight('Entry_Pillar_Light_1', 13.72, 1.80, -6.40, 0);
      addPillarLight('Entry_Pillar_Light_2', 15.10, 1.80, -6.40, 0);

      // 2x Pillar Lights flanking Garage Panel-Lift Door at 1800mm above garage ground level (0.56 + 1.80 = 2.36m, wall face x = 6.50)
      addPillarLight('Garage_Pillar_Light_1', 6.50, 0.56 + 1.80, -8.34, -Math.PI / 2);
      addPillarLight('Garage_Pillar_Light_2', 6.50, 0.56 + 1.80, -13.84, -Math.PI / 2);
    }

    // Office/Bath/PWDR NW wall (x = 6.38..13.21, z = -8.04) — shared interior plaster on the south face.
    addBox(6.83, hOffice, 0.22, 6.38 + 6.83 / 2, hOffice / 2, -8.04, [matCharcoal, matCharcoal, matCharcoal, matCharcoal, matInteriorWall, matCharcoal]);

    // Ordinary Outside Garden Tap on NW wall right beside Garage NE corner & driveway
    // (x = 6.95, z = -8.16, y = 1.15 -> ~580mm above driveway, directly behind Bath/PWDR plumbing & above GP pit!)
    {
      const tapGroup = new THREE.Group();
      const matBrass = new THREE.MeshStandardMaterial({ color: 0xc8a45a, roughness: 0.28, metalness: 0.85 });
      // Wall flange plate
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.015, 16), matBrass);
      flange.rotation.x = Math.PI / 2;
      flange.position.set(6.95, 1.15, -8.155);
      tapGroup.add(flange);
      // Horizontal bibcock pipe projecting -Z onto driveway
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 12), matBrass);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(6.95, 1.15, -8.21);
      tapGroup.add(pipe);
      // Downward spout
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.011, 0.06, 12), matBrass);
      spout.position.set(6.95, 1.12, -8.255);
      tapGroup.add(spout);
      // Top T-handle spindle + cross-bar
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 10), matBrass);
      stem.position.set(6.95, 1.175, -8.22);
      tapGroup.add(stem);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.012, 0.014), matBrass);
      handle.position.set(6.95, 1.198, -8.22);
      tapGroup.add(handle);

      // Dual-Outlet (Twin) Brass Garden Tap mounted on outer NE Deck Steel Post (x = 19.905, z = 2.16, facing East +X)
      // Walk-up accessible in full open air at the eastern corner — 1 outlet for quick hose, 1 for future irrigation/spa!
      const rx = 19.905;
      const rz = 2.16;
      const ry = terrainHeight(rx + 0.1, rz) + 0.72;
      // Neat vertical supply pipe clipped cleanly down the post from under-deck framing (y = -0.22 down to tap)
      const riserH = Math.max(0.20, -0.22 - ry);
      if (ry < -0.22) {
        const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, riserH, 10), matBrass);
        riser.position.set(rx + 0.012, ry + riserH / 2, rz);
        tapGroup.add(riser);
      }
      const rFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.014, 16), matBrass);
      rFlange.rotation.z = Math.PI / 2;
      rFlange.position.set(rx + 0.007, ry, rz);
      tapGroup.add(rFlange);
      const rPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.09, 12), matBrass);
      rPipe.rotation.z = Math.PI / 2;
      rPipe.position.set(rx + 0.052, ry, rz);
      tapGroup.add(rPipe);
      // Horizontal twin manifold bar (along Z) splitting into 2 independent brass outlets
      const rTee = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 12), matBrass);
      rTee.rotation.x = Math.PI / 2;
      rTee.position.set(rx + 0.095, ry, rz);
      tapGroup.add(rTee);
      for (const oz of [rz - 0.055, rz + 0.055]) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.011, 0.06, 12), matBrass);
        sp.position.set(rx + 0.095, ry - 0.03, oz);
        tapGroup.add(sp);
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 10), matBrass);
        st.position.set(rx + 0.095, ry + 0.025, oz);
        tapGroup.add(st);
        const hd = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.055), matBrass);
        hd.position.set(rx + 0.095, ry + 0.048, oz);
        tapGroup.add(hd);
      }

      group.add(tapGroup);
    }
  }

  // 4. Garage (x = 0..6.48)
  {
    const yRidge = 4.65 - 0.06;
    const yOfficeTop = mainWallTopY(-8.04);
    const yGutter = garageRoofY(-14.13) - 0.06;
    const stepZ = 0.105; // z = -8.04 .. -8.145 flush junction with straight NW wall

    const totalW = stepZ + 5.985; // 6.09m full garage front wall (z = -8.04..-14.13)
    const doorW = 5.10;
    const doorMargin = (totalW - doorW) / 2; // 0.495m symmetric piers on both left & right!

    // Single continuous garage front wall starting FLUSH at z = -8.04 (zero stub poking south!)
    const gs = new THREE.Shape();
    gs.moveTo(0, 0);
    gs.lineTo(totalW, 0);
    gs.lineTo(totalW, yGutter);
    gs.lineTo(stepZ, yRidge);
    gs.lineTo(0, yOfficeTop);
    gs.closePath();

    const gHole = new THREE.Path();
    gHole.moveTo(doorMargin, 0.56);
    gHole.lineTo(doorMargin + doorW, 0.56);
    gHole.lineTo(doorMargin + doorW, 2.66);
    gHole.lineTo(doorMargin, 2.66);
    gHole.closePath();
    gs.holes.push(gHole);

    addExtrudedWall(gs, 0.22, matMidGrey, [6.28, 0, -8.04], Math.PI / 2);

    // Solid internal dividing wall between Garage and Master/WIR/Bath wing (z=-8.04, full ridge height)
    // with Door 6 (870W x 2080H internal garage entry door at top of Stair A, x=4.42, base y=+0.56) per PD26221-05/06!
    {
      const garDiv = new THREE.Shape();
      garDiv.moveTo(0, 0);
      garDiv.lineTo(6.28, 0);
      garDiv.lineTo(6.28, yRidge);
      garDiv.lineTo(0, yRidge);
      garDiv.closePath();
      const d6Hole = new THREE.Path();
      d6Hole.moveTo(3.70, 0.56);
      d6Hole.lineTo(3.70 + 0.87, 0.56);
      d6Hole.lineTo(3.70 + 0.87, 0.56 + 2.08);
      d6Hole.lineTo(3.70, 0.56 + 2.08);
      d6Hole.closePath();
      garDiv.holes.push(d6Hole);
      addExtrudedWall(garDiv, 0.22, matInteriorWall, [0.10, 0, -8.15], 0);
    }
    // Garage slab floor & flat 2400mm ceiling (ceiling in roofGroup so No Roof mode shows garage interior!)
    addBox(6.16, 0.08, 5.80, 3.22, 0.56, -11.08, matConcreteBench, false, true);
    addBox(6.16, 0.08, 5.80, 3.22, 0.56 + 2.40, -11.08, matInteriorCeiling, false, true, roofGroup);

    const doorCenterZ = -8.04 - totalW / 2; // exact center of garage front wall face (z = -8.04..-14.13)
    addBox(0.08, 2.10, 5.12, 6.42, 0.56 + 1.05, doorCenterZ, matGarageDoor, true, true, garageDoorGroup);
    for (let r = 1; r < 5; r++) {
      addBox(0.10, 0.018, 5.12, 6.43, 0.56 + r * 0.42, doorCenterZ, matFrame, true, true, garageDoorGroup);
    }

    // Garage NW rear wall -> James Hardie Scyon EasyLap Dark Grey/Charcoal (per PD26221-08/09)
    addBox(6.48, yGutter - 0.56, 0.22, 3.24, 0.56 + (yGutter - 0.56) / 2, -14.02, matEasyLapDark);

    // PD26221-05/16/17 Rev04 Garage NW-NE corner projecting switchboard/meter pier (440mm wide x 380mm deep at x=6.26, z=-14.13)
    const sbPierH = yGutter - 0.56;
    addBox(0.44, sbPierH, 0.38, 6.26, 0.56 + sbPierH / 2, -14.13 - 0.19, matMidGrey);
    // Electrical switchboard / meter box recess panel (S.B. per PD26221-16)
    addBox(0.04, 0.65, 0.30, 6.49, 0.56 + 1.45, -14.32, matFrame).name = 'Switchboard_Panel';

    const sw = new THREE.Shape();
    sw.moveTo(0, 0);
    sw.lineTo(14.13, 0);
    sw.lineTo(14.13, yGutter);
    sw.lineTo(8.145, yRidge);
    sw.lineTo(0, mainWallTopY(0));
    sw.closePath();

    // PD26221-05/06/09 Rev04 SW Gable Wall openings:
    //   - W7 (1510W x 600H fixed highlight window in Ensuite, u = 5.25..6.76, sill 1.59 m above FFL)
    //   - Door 13 (920W x 2100H external solid door into Garage, u = 12.18..13.10, sill 0.56)
    const w7Hole = new THREE.Path();
    w7Hole.moveTo(5.25, W7_SILL);
    w7Hole.lineTo(5.25 + 1.51, W7_SILL);
    w7Hole.lineTo(5.25 + 1.51, W7_SILL + 0.60);
    w7Hole.lineTo(5.25, W7_SILL + 0.60);
    w7Hole.closePath();
    sw.holes.push(w7Hole);

    const d13Hole = new THREE.Path();
    d13Hole.moveTo(12.18, 0.56);
    d13Hole.lineTo(12.18 + 0.92, 0.56);
    d13Hole.lineTo(12.18 + 0.92, 0.56 + 2.10);
    d13Hole.lineTo(12.18, 0.56 + 2.10);
    d13Hole.closePath();
    sw.holes.push(d13Hole);

    // SW Elevation -> James Hardie Scyon EasyLap Dark Grey/Charcoal (per PD26221-09 South-Western Elevation!)
    addExtrudedWall(sw, 0.22, matEasyLapDark, [0.0, 0, 0], Math.PI / 2, 'front');
    // Clear glass (owner): the 1.59 m sill above the floor gives the privacy
    addWindowFrame(0.11, W7_SILL, -5.25, 1.51, 0.60, Math.PI / 2, 0, 0, 0, { sign: ['W7', 'fixed'] });
    // Door 13 solid composite external door leaf & frame on SW garage wall (opens in Walk-In mode!)
    addBox(0.12, 2.12, 0.05, 0.08, 0.56 + 1.06, -12.19, matFrame);
    addBox(0.12, 2.12, 0.05, 0.08, 0.56 + 1.06, -13.09, matFrame);
    addBox(0.12, 0.05, 0.94, 0.08, 0.56 + 2.10, -12.64, matFrame);
    door13Leaf = addBox(0.06, 2.04, 0.86, 0.04, 0.56 + 1.02, -12.64, matGarageDoor);
  }

  // Garage power (owner): four double GPOs in place of the plan's four plus three extras.
  // The EV charger is hard-wired on its own circuit (energyIdeas.js).
  // Indicative rough-in locations; heights reference the +0.56 garage FFL.
  {
    const electrical = new THREE.Group();
    electrical.name = 'Garage_Double_GPOs';
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xf0eeea, roughness: 0.48 });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x25272a, roughness: 0.85 });
    const switchMat = new THREE.MeshStandardMaterial({ color: 0xd8d7d2, roughness: 0.55 });
    const addDoubleGPO = (name, x, z, heightAFFL, rotationY, purpose, floorY = 0.56, planned = false) => {
      const outlet = new THREE.Group();
      outlet.name = name;
      outlet.position.set(x, floorY + heightAFFL, z);
      outlet.rotation.y = rotationY;
      outlet.userData = { purpose, heightAFFL, type: 'Double switched GPO', proposed: !planned };
      const part = (w, h, d, px, py, pz, mat, angle = 0) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(px, py, pz);
        mesh.rotation.z = angle;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        outlet.add(mesh);
      };
      part(0.116, 0.076, 0.012, 0, 0, 0, plateMat);
      for (const sx of [-0.029, 0.029]) {
        // Australian three-pin socket and its individual rocker switch.
        part(0.004, 0.011, 0.002, sx - 0.009, -0.001, 0.007, slotMat, -Math.PI / 6);
        part(0.004, 0.011, 0.002, sx + 0.009, -0.001, 0.007, slotMat, Math.PI / 6);
        part(0.004, 0.012, 0.002, sx, -0.018, 0.007, slotMat);
        part(0.020, 0.013, 0.004, sx, 0.023, 0.008, switchMat);
        part(0.002, 0.005, 0.001, sx, 0.024, 0.0105, slotMat);
      }
      (planned ? planOutlets : electrical).add(outlet);
      return outlet;
    };
    const FFL = 0.06; // finished floor surface in the house
    const planOutlets = new THREE.Group();
    planOutlets.name = 'PD26221_16_Rev04_Double_GPOs';
    // Owner changes to the plan: entry bench, breakfast bar end and powder room outlets removed,
    // garage outlets replaced by the four below, kitchen bench outlets moved out to the ends of the bench, bath outlet moved to the vanity's left.
    // Positions follow the double-outlet semicircles, including paired symbols
    // on opposite faces. Mounting heights are illustrative where unspecified.
    const east = Math.PI / 2, west = -east, north = Math.PI, south = 0;
    const locations = [
      ['Ensuite vanity', 1.711, -4.35, west, 1.10], // right side of vanity, proud of wall tile
      ['Stair landing', 4.827, -6.53, west],
      ['Bath vanity', 4.949, -5.16, east, 1.10], // owner: left of the vanity, proud of wall tile
      ['Office hall wall', 11.32, -5.053, north],
      ['Office east wall', 13.09, -6.34, west],
      ['Office floor lamp', 12.50, -7.926, south, 0.30], // Double GPO @ 300mm AFFL on north wall right beside Office floor lamp
      ['Master west 1', 0.228, -3.02, east],
      ['Master west 2', 0.228, -0.68, east],
      ['Master TV', 3.537, -1.75, west, 1.38], // Recessed power behind wall-mounted Master TV facing King bed
      // Bed 2 (3 mirrored double GPOs @ 300mm AFFL: behind bedside z=-0.46, under desk z=-2.68, opposite window corner z=-0.46)
      ['Bedroom 2 shared bedside', 6.625, -0.46, west],
      ['Bedroom 2 shared desk', 6.625, -2.68, west],
      ['Bedroom 2 opposite wall', 3.643, -0.46, east],
      // Bedroom 3 outlets
      ['Bedroom 3 shared bedside', 6.735, -0.46, east],
      ['Bedroom 3 door-side bedside', 6.735, -2.68, east],
      ['Bedroom 3 opposite wall', 9.717, -0.46, west],
      ['Hall', 8.145, -4.053, north], // owner: on the Bed 3 wall, straight opposite the powder room door
      ['HRV cupboard', 9.823, -3.44, east, 1.50],
      ['Laundry dryer 1', 9.823, -2.39, east, 1.10],
      ['Laundry dryer 2', 9.823, -2.09, east, 1.10],
      ['Laundry washer', 9.823, -0.62, east, 1.10],
      ['Store', 11.99, -3.303, north],
      ['Fridge', 13.218, -3.41, east],
      ['Kitchen bench', 13.218, -1.24, east, 1.10],
      ['Kitchen bench fridge side', 13.218, -2.80, east, 1.10], // owner addition
      ['Kitchen island east wall', 15.36, -0.228, north, 1.12], // above island benchtop next to sink (kettle / phone)
      ['Living TV 1', 16.70, -6.452, south],
      ['Living TV 2', 16.94, -6.452, south],
      ['Living behind TV', 17.55, -6.452, south, 1.32],              // Recessed power directly behind wall-mounted 65" TV
      ['Living north wall NW corner', 19.772, -6.08, west, 0.30],    // Router / robot-vac power near NW corner of front/north wall
      ['Dining east wall near BBQ', 19.32, -0.228, north, 0.30],  // Inside face of east/deck wall northern pier behind the BBQ
    ];
    for (const [room, x, z, facing, height = 0.30] of locations) {
      const floor = room === 'Stair landing' ? 0.56 : FFL;
      addDoubleGPO('GPO_' + room, x, z, height, facing, room, floor, true);
    }
    // ---------------------------------------------------------------
    // Light switches (owner layout, replacing PD26221-16): one plate where you walk past rather than
    // one per room, 1100 mm above the floor to the centre. Each entry lists its buttons from the top (four: two by two, row by row);
    // '~' marks a rotary dimmer, '2' a light that also works from another plate.
    // Display only: they do not switch the lights.
    // ---------------------------------------------------------------
    {
      const switches = new THREE.Group();
      switches.name = 'Light_Switches';
      const HEIGHT = 1.10;
      const dial = new THREE.CylinderGeometry(0.0115, 0.0125, 0.012, 24).rotateX(Math.PI / 2);
      const addSwitch = (name, x, z, facing, buttons, { floor = FFL, height = HEIGHT } = {}) => {
        const g = new THREE.Group();
        g.name = 'Switch_' + name.replace(/\W+/g, '_');
        g.position.set(x, floor + height, z);
        g.rotation.y = facing;
        g.userData = { purpose: name, heightAFFL: height, buttons };
        const part = (geometry, y, pz, mat, x = 0) => {
          const m = new THREE.Mesh(geometry, mat);
          m.position.set(x, y, pz);
          m.receiveShadow = true;
          g.add(m);
        };
        part(new THREE.BoxGeometry(0.076, 0.116, 0.012), 0, 0, plateMat);
        buttons.forEach((button, i) => {
          const grid = buttons.length === 4;
          const y = grid ? (i < 2 ? 0.018 : -0.018) : ((buttons.length - 1) / 2 - i) * 0.032;
          const x = grid ? (i % 2 ? 0.017 : -0.017) : 0;
          if (button.startsWith('~')) {
            part(dial, y, 0.012, switchMat, x);
            part(new THREE.BoxGeometry(0.002, 0.008, 0.001), y + 0.005, 0.0183, slotMat, x);
          } else {
            part(new THREE.BoxGeometry(0.026, 0.024, 0.002), y, 0.0065, slotMat, x);
            part(new THREE.BoxGeometry(0.022, 0.020, 0.005), y, 0.0085, switchMat, x);
          }
        });
        switches.add(g);
      };
      // Kitchen, living and entrance
      addSwitch('Front door', 13.74, -6.17, south, ['Entrance lamp', 'Outside pillar lights']);
      addSwitch('Hall end by kitchen', 12.95, -4.941, south, ['2 Hall, 3 downlights']);
      // Living side of the splayed wall behind the entrance, just past the timber screen (owner)
      addSwitch('Living, behind the entrance', 15.537, -6.294, Math.atan2(0.28, 0.50), ['Living downlights', '~ Palka wall lights']);
      // Bench wall between W2 (ends x 14.66) and W1 (starts x 15.85): each plate 100 mm from its window (owner)
      addSwitch('Kitchen, by the window', 14.66 + 0.10, -0.226, north, ['Line pendant', 'Kitchen downlights', 'Upper cabinet LED strip', 'Under-island LED strip']);
      addSwitch('Deck door, bench side', 15.85 - 0.10, -0.226, north, ['Dining pendant', '~ Deck']);
      // Hall and garage steps
      addSwitch('Hall by main bath, stair side', 4.821, -5.07, west, ['2 Hall, 3 downlights', '2 Downlight near garage']);
      // on the handle side of Door 6, not behind its open leaf (owner)
      addSwitch('Garage steps', 4.821, -7.60, west, ['2 Downlight near garage'], { floor: 0.56 });
      addSwitch('Garage', 3.72, -8.153, north, ['Garage'], { floor: 0.60 });
      // Bedrooms and office
      addSwitch('Master door', 3.533, -3.86, west, ['~2 Pendants', '2 Downlights', 'Walk-in robe']);
      for (const [side, z] of [['left', -0.685], ['right', -3.015]]) { // above each bedside table
        addSwitch('Master bedside ' + side, 0.228, z, east, ['2 Pendants', '2 Downlights']); // clear above the lamp shade
      }
      addSwitch('Bedroom 2', 5.45, -3.941, south, ['Downlights', '~ Wall light']);
      addSwitch('Bedroom 3', 7.88, -3.941, south, ['Downlights', '~ Wall light']);
      addSwitch('Office', 10.84, -5.059, north, ['Downlights']);
      // Wet areas and pantry
      addSwitch('Ensuite', 1.32, -4.063, north, ['Downlight', 'Shower lights', 'Mirror']);
      addSwitch('Main bath', 5.68, -5.063, north, ['Downlight', 'Bath and shower lights', 'Wall lights']);
      addSwitch('Powder room', 8.72, -5.059, north, ['Ceiling light']);
      addSwitch('Laundry', 11.421, -2.84, west, ['Laundry']);
      addSwitch('Pantry', 13.098, -1.35, west, ['Pantry']);
      group.add(switches);
    }
    // ---------------------------------------------------------------
    // Livability audit item 8: service rough-ins (indicative positions).
    // ---------------------------------------------------------------
    {
      const svc = new THREE.Group();
      svc.name = 'Audit_Item8_Service_RoughIns';
      const ceil = 2.55;
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.6 });
      const greyMat = new THREE.MeshStandardMaterial({ color: 0xc9cbcd, roughness: 0.5 });
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xfff1d6, emissive: 0xffd29c, emissiveIntensity: 0.85, roughness: 0.6,
      });
      lighting?.onMoodChange(mood => {
        ledMat.emissiveIntensity = mood === 'dusk' ? 1.35 : mood === 'golden' ? 0.85 : 0.3;
      });
      const mount = (name, x, y, z, rotY, purpose) => {
        const g = new THREE.Group();
        g.name = name;
        g.position.set(x, y, z);
        g.rotation.y = rotY;
        g.userData = { purpose, auditItem: 8 };
        svc.add(g);
        return g;
      };
      const box = (parent, w, h, d, x, y, z, mat) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
        return m;
      };

      // 1) NBN + patch hub in Hall STORE (back wall z=-3.25, interior face -3.305).
      {
        const hub = mount('NBN_Patch_Hub_Hall_Store', 12.45, 0, -3.305, north,
          'NBN NTD + Cat-6 patch panel / router; ventilated store');
        box(hub, 0.22, 0.30, 0.05, -0.38, 1.60, 0.025, greyMat);   // NBN NTD
        box(hub, 0.46, 0.56, 0.14, 0.18, 1.48, 0.07, darkMat);     // Wall-mount data enclosure
        for (let i = 0; i < 3; i++) box(hub, 0.40, 0.012, 0.005, 0.18, 1.62 - i * 0.045, 0.142, greyMat); // patch rows
        box(hub, 0.40, 0.025, 0.30, 0.18, 1.05, 0.15, greyMat);    // Router shelf
        box(hub, 0.26, 0.04, 0.16, 0.18, 1.085, 0.12, darkMat);    // Router
        addDoubleGPO('GPO_Data_Hub', 12.35, -3.303, 1.25, north, 'Data hub power', FFL);
        // Ventilation grille high in Door 14's hallway wall above the store.
        const vent = mount('Hall_Store_Vent', 12.24, 2.30, -4.06, north, 'Passive vent for data hub');
        box(vent, 0.30, 0.10, 0.01, 0, 0, 0, greyMat);
      }

      // 2) Cat-6 data outlets beside existing GPOs (Living TV, Office, Master, Bed 2, Bed 3).
      const addDataPoint = (room, x, z, rotY, h = 0.30) => {
        const d = mount('Cat6_' + room, x, FFL + h, z, rotY, 'Cat-6 data outlet → hub');
        box(d, 0.076, 0.116, 0.012, 0, 0, 0, greyMat);
        box(d, 0.018, 0.016, 0.004, 0, 0.012, 0.007, new THREE.MeshStandardMaterial({ color: 0x2b6fb3 }));
      };
      addDataPoint('Living_TV', 17.18, -6.452, south);
      addDataPoint('Office', 13.09, -6.58, west);
      addDataPoint('Master', 3.537, -1.96, west, 1.38);
      addDataPoint('Bed_2', 6.625, -2.86, west);
      addDataPoint('Bed_3', 6.735, -2.86, east);

      // 3) Ceiling PoE Wi-Fi access points: Hall and Living (raked ceiling, 10°).
      const addAP = (name, x, y, z, tilt = 0) => {
        const ap = mount(name, x, y, z, 0, 'Ceiling PoE Wi-Fi AP');
        ap.rotation.x = tilt;
        // Distinct look: slate-blue puck with a glowing blue status ring (vs warm round
        // downlights and grey square HRV vents).
        const matAPBody = new THREE.MeshStandardMaterial({ color: 0x4f6f94, roughness: 0.45 });
        const matAPRing = new THREE.MeshStandardMaterial({ color: 0x7fc4ff, emissive: 0x3aa0ff, emissiveIntensity: 1.6 });
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.105, 0.035, 32), matAPBody);
        disc.position.y = -0.0175;
        ap.add(disc);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 32), matAPRing);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.036;
        ap.add(ring);
        const top = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 32), matAPRing); // visible from above
        top.rotation.x = Math.PI / 2;
        top.position.y = 0.001;
        ap.add(top);
      };
      addAP('WiFi_AP_Hall', 6.78, ceil, -4.50); // midway between two downlights
      const livingCeilY = (mainRoofY(-6.4) + mainRoofY(-0.2)) / 2 - 0.48 - 0.041; // underside at z=-3.30
      addAP('WiFi_AP_Living', 17.20, livingCeilY, -3.30, (10.0 * Math.PI) / 180);

      // 4) Master bedside switches: see Light_Switches above.

      // 5) Extra GPOs: 2x WIP bench (nib wall east face), robot-vac (Hall STORE), stick-vac (Utility CUP'D).
      addDoubleGPO('GPO_WIP_Bench_1', 11.535, -2.90, 1.10, east, 'WIP bench appliances', FFL);
      addDoubleGPO('GPO_WIP_Bench_2', 11.535, -1.85, 1.10, east, 'WIP bench appliances', FFL);
      addDoubleGPO('GPO_Robot_Vac', 11.535, -3.62, 0.15, east, 'Robot-vac dock (130mm plinth gap)', 0);
      addDoubleGPO('GPO_Stick_Vac', 9.823, -3.70, 1.20, east, "Stick-vac charger inside Utility CUP'D", FFL);

      // 6) 24V under-cabinet LED strips: Kitchen overheads either side of the hood + WIP shelf.
      for (const dz of [-0.60, 0.60]) {   // under the two outer overhead doors (hood in the middle)
        const s = mount('LED_Strip_Kitchen', 13.55, 1.685, -2.02 + dz, 0, '24V under-cabinet LED');
        box(s, 0.012, 0.008, 0.55, 0, 0, 0, ledMat);
      }
      for (const height of shelfHeights) {
        const strip = mount('LED_Strip_WIP', 11.82, height - shelfThickness/2 - 0.001, -2.25, 0, '24V under-shelf LED');
        box(strip, 0.012, 0.003, 1.88, 0, 0, 0, ledMat);
      }

      group.add(svc);
    }

    group.add(planOutlets);
    // 1. Ceiling, centred on the roller door and about 3 m in, where the opener motor hangs.
    const opener = addDoubleGPO('Garage_GPO_Door_Opener', 3.20, -11.085, 2.353, 0, 'Roller door opener / camera');
    opener.rotation.x = Math.PI / 2;
    roofGroup.add(opener); // hides with the ceiling
    // 2. NW wall in the corner by Door 13: reachable above a chest freezer, bikes park alongside.
    addDoubleGPO('Garage_GPO_Freezer_EBike', 1.40, -13.895, 1.20, 0, 'Freezer / e-bike charging');
    // 3. SW wall inside the plan's long cupboard (z -11.7..-8.1), at the end nearest Door 13.
    addDoubleGPO('Garage_GPO_Cupboard', 0.235, -11.30, 1.10, Math.PI / 2, 'Tool batteries / stick vacuum');
    // 4. Dividing wall between Door 6 and the roller door, closest to the car and driveway.
    addDoubleGPO('Garage_GPO_Beside_Door_6', 5.30, -8.165, 1.10, Math.PI, 'Car vacuum / tyre pump / pressure washer');
    group.add(electrical);
  }

  // 5. SE Rear/Deck Wall (z = 0.0) — updated to PD26221-06/09 Rev04 Window Schedule!
  {
    const hSE = mainWallTopY(0.0);
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(19.78, 0);
    s.lineTo(19.78, hSE);
    s.lineTo(0, hSE);
    s.closePath();

    const seOpenings = [
      { x: 1.15, w: 1.81, sill: 0.65, h: 1.50, mullions: 0, transom: 0.40, opening: { type: 'awning', pane: 'lower', sign: ['W6', 'bottom pushes out'] } },  // W6 Master (1500x1810 awning, horizontal bar below mid)
      { x: 4.385, w: 1.50, sill: 0.65, h: 1.50, mullions: 0, transom: 0.40, opening: { type: 'awning', pane: 'lower', sign: ['W5', 'bottom pushes out'] } }, // W5 Bed 2 (1500x1500 awning, horizontal bar below mid)
      { x: 7.475, w: 1.50, sill: 0.65, h: 1.50, mullions: 0, transom: 0.40, opening: { type: 'awning', pane: 'lower', sign: ['W4', 'bottom pushes out'] } }, // W4 Bed 3 (1500x1500 awning, horizontal bar below mid)
      { x: 10.44, w: 0.91, sill: 0.35, h: 1.80, mullions: 0, transom: 0, opening: { type: 'tilt', turn: 'left', sign: ['W3', 'tilts or swings in'] } },    // W3 Laundry (1800x910 Tilt&Turn, one undivided pane per owner; also swings in, hinged the opposite way to W2) — fully WEST of the laundry|pantry wall (x 11.48), per PD26221-05
      { x: 13.75, w: 0.91, sill: 0.35, h: 1.80, mullions: 0, transom: 0, opening: { type: 'tilt', turn: 'right', sign: ['W2', 'tilts or swings in'] } },    // W2 Kitchen (1800x910 Tilt&Turn Rev04, one undivided pane per owner; also swings in, hinged on the pantry side)
      { x: 15.85, w: 3.01, sill: 0.02, h: 2.10, mullions: 1, transom: 0, opening: { type: 'slide', sign: ['W1', 'slides north-east'] } },    // W1 Dining Sliding Door (2100x3010)
    ];

    for (const op of seOpenings) {
      const hole = new THREE.Path();
      hole.moveTo(op.x, op.sill);
      hole.lineTo(op.x + op.w, op.sill);
      hole.lineTo(op.x + op.w, op.sill + op.h);
      hole.lineTo(op.x, op.sill + op.h);
      hole.closePath();
      s.holes.push(hole);

      addWindowFrame(op.x, op.sill, -0.10, op.w, op.h, 0, 0, op.mullions, op.transom, op.opening);
    }

    addExtrudedWall(s, 0.22, matCharcoal, [0, 0, -0.22], 0, 'back');
  }

  // 6. PD26221-04 FLOOR-PLAN-FAITHFUL WARMLY LIT INTERIOR (Master, Bed 2, Bed 3, Utility/WIP, Ens, WIR, Bath, WC, Office, Hall, Kitchen/Dining/Living)
  {
    const ceilH = 2.55; // 2550mm flat ceiling per PD26221-07 Elevations

    // Warm Tasmanian Oak timber base floor (Living, Dining, Kitchen, Entry & Hallway)
    // Both floor slabs use world-space UVs so plank width/length stay identical and joints
    // line up across them (per-face UVs squashed the 1.80m-deep NW strip to ~60mm planks).
    // Scale matches the main slab's original look under the shared texture repeat (5, 3).
    // Also used for the Stair A treads/landing: top faces map (x, z); vertical faces map
    // (x or z, y) so risers and landing edges show horizontal boards, not smeared streaks.
    const worldFloorUV = (mesh) => {
      const g = mesh.geometry;
      const pos = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv;
      const p = mesh.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + p.x, y = pos.getY(i) + p.y, z = pos.getZ(i) + p.z;
        const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
        if (ny > 0.5) uv.setXY(i, x / 19.56, -z / 6.46);
        else if (nx > 0.5) uv.setXY(i, z / 19.56, y / 6.46);
        else uv.setXY(i, x / 19.56, y / 6.46);
      }
      uv.needsUpdate = true;
      return mesh;
    };
    // Stop inside the NW walls and at the closed face of Door 1, so no floor shows outside.
    worldFloorUV(addBox(15.18, 0.06, 6.10, 7.81, 0.03, -3.27, matBlackbuttFloor, false, true));
    worldFloorUV(addBox(4.38, 0.06, 6.25, 17.59, 0.03, -3.345, matBlackbuttFloor, false, true));
    addBox(0.99, 0.066, 0.09, 14.41, 0.033, -6.365, matFrame); // Door 1 threshold
    worldFloorUV(addBox(13.00, 0.06, 1.80, 6.70, 0.03, -7.10, matBlackbuttFloor, false, true));

    // PD26221-15 specifies wool carpet in Master, WIR, Bed 2, Bed 3 & Office/Bed 4.
    // Owner preference: continue the Tasmanian Oak floor through these rooms instead,
    // so the carpet overlays are omitted and the base oak floor above shows through.
    const showBedroomCarpet = false;
    if (showBedroomCarpet) {
      addBox(3.34, 0.012, 3.74, 1.88, 0.066, -2.11, matCarpet, false, true); // Master Bedroom carpet
      addBox(1.74, 0.012, 3.88, 2.68, 0.066, -5.96, matCarpet, false, true); // Walk-In Robe (WIR) carpet
      addBox(2.98, 0.012, 3.74, 5.13, 0.066, -2.11, matCarpet, false, true); // Bed 2 carpet
      addBox(2.98, 0.012, 3.74, 8.22, 0.066, -2.11, matCarpet, false, true); // Bed 3 carpet
      addBox(4.28, 0.012, 2.88, 10.94, 0.066, -6.48, matCarpet, false, true); // Office / Bed 4 carpet
    }

    // Flat 2700mm Entry ceiling + upper bulkhead closing up to the raked roof (in roofGroup for No Roof mode!)
    const entryCeilH = 2.70; // 2700mm entry ceiling height
    {
      const eX0 = 13.15, eX1 = 15.20, eZ0 = -6.22, eZ1 = -5.00;
      const eW = eX1 - eX0, eD = eZ1 - eZ0;
      // Slab edges sit 3mm behind the bulkhead faces so the plaster covers them without z-fighting.
      addBox(eW - 0.003, 0.08, eD - 0.003, (eX0 + eX1 - 0.003) / 2, entryCeilH + 0.04, (eZ0 + eZ1 - 0.003) / 2, matInteriorCeiling, false, true, roofGroup);
      // Bulkhead fascia panels from 2700mm up to raked ceiling along east (x = 15.18) and south (z = -5.02) edges
      const rakedAt = (z) => (mainRoofY(-6.4) + mainRoofY(-0.2)) / 2 - 0.48 - 0.041 - (z + 3.30) * Math.tan((10.0 * Math.PI) / 180);
      const bhSouthH = Math.max(0.1, rakedAt(eZ1) - entryCeilH);
      addBox(eW, bhSouthH, 0.08, (eX0 + eX1) / 2, entryCeilH + 0.002 + bhSouthH / 2, eZ1 - 0.04, matInteriorWall, false, true, roofGroup);
      const bhEastH = Math.max(0.1, rakedAt((eZ0 + eZ1) / 2) - entryCeilH);
      addBox(0.08, bhEastH, eD, eX1 - 0.04, entryCeilH + 0.002 + bhEastH / 2, (eZ0 + eZ1) / 2, matInteriorWall, false, true, roofGroup);
    }

    // Flat ceiling over bedroom / wet-area / office wing (in roofGroup for No Roof dollhouse mode!)
    addBox(13.05, 0.08, 7.20, 6.72, ceilH + 0.04, -3.82, matInteriorCeiling, false, true, roofGroup);

    // Continue the flat ceiling to the ensuite shower wall behind the Habo lights.
    addBox(1.51, 0.08, 0.51, 0.975, ceilH + 0.04, -7.675, matInteriorCeiling, false, true, roofGroup);
    // Likewise from the main bathroom through to the office.
    addBox(8.115, 0.08, 0.51, 8.9925, ceilH + 0.04, -7.675, matInteriorCeiling, false, true, roofGroup);

    // Raked ceiling over Living / Dining / Kitchen (in roofGroup for No Roof dollhouse mode!)
    const rakedCeil = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.08, 6.20), matInteriorCeiling);
    rakedCeil.position.set(16.48, (mainRoofY(-6.4) + mainRoofY(-0.2)) / 2 - 0.48, -3.30);
    rakedCeil.rotation.x = (10.0 * Math.PI) / 180;
    roofGroup.add(rakedCeil);

    const matJapandiCab = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xd6cec0, roughness: 0.58, metalness: 0.02 }));
    const matIntDoor = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xbeb09e, roughness: 0.52, metalness: 0.02 }));
    const matDoorJamb = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xbeb09e, roughness: 0.52, metalness: 0.02 }));
    const matHandle = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.35, metalness: 0.65 });

    const addIntDoorLeaf = (hx, hy, hz, w, h, wallAng, swingAng, view = null) => {
      const dg = new THREE.Group();
      dg.position.set(hx, hy, hz);
      const defaultRot = wallAng + swingAng;
      const openRot = wallAng + Math.sign(swingAng) * 1.48; // ~85° wide open in Walk-In mode!
      dg.rotation.y = defaultRot;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), matIntDoor);
      leaf.position.set(w / 2, h / 2, 0);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      dg.add(leaf);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.08), matHandle);
      knob.position.set(w - 0.11, 0.96, 0);
      dg.add(knob);
      group.add(dg);
      if (swingAng !== 0) movableDoors.push({ group: dg, defaultRot, openRot, view });
    };

    const addIntWall = (x0, z0, x1, z1, h = ceilH, doors = []) => {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const ang = Math.atan2(-dz, dx);
      const ux = dx / len, uz = dz / len;
      const doorH = 2.08;

      const sorted = [...doors].sort((a, b) => a.u - b.u);
      let cur = 0;
      for (const d of sorted) {
        const dStart = Math.max(cur, d.u - d.w / 2);
        const dEnd = Math.min(len, d.u + d.w / 2);
        // Solid wall segment before doorway
        if (dStart - cur > 0.04) {
          const segLen = dStart - cur;
          const mid = cur + segLen / 2;
          const m = new THREE.Mesh(new THREE.BoxGeometry(segLen, h, 0.11), matInteriorWall);
          m.position.set(x0 + ux * mid, h / 2, z0 + uz * mid);
          m.rotation.y = ang;
          m.receiveShadow = true;
          group.add(m);
        }
        // Header lintel above doorway (doorH .. h) — receiveShadow matches adjacent wall segments!
        if (h > doorH + 0.04) {
          const hh = h - doorH;
          const mid = (dStart + dEnd) / 2;
          const hdr = new THREE.Mesh(new THREE.BoxGeometry(dEnd - dStart, hh, 0.11), matInteriorWall);
          hdr.position.set(x0 + ux * mid, doorH + hh / 2, z0 + uz * mid);
          hdr.rotation.y = ang;
          hdr.receiveShadow = true;
          group.add(hdr);
        }
        // Door jambs (left, right, head)
        for (const ju of [dStart + 0.018, dEnd - 0.018]) {
          const j = new THREE.Mesh(new THREE.BoxGeometry(0.036, doorH, 0.125), matDoorJamb);
          j.position.set(x0 + ux * ju, doorH / 2, z0 + uz * ju);
          j.rotation.y = ang;
          group.add(j);
        }
        const jTop = new THREE.Mesh(new THREE.BoxGeometry(dEnd - dStart, 0.036, 0.125), matDoorJamb);
        jTop.position.set(x0 + ux * ((dStart + dEnd) / 2), doorH - 0.018, z0 + uz * ((dStart + dEnd) / 2));
        jTop.rotation.y = ang;
        group.add(jTop);

        // Door leaf (swinging ajar ~40° or double cupboard doors)
        if (d.noLeaf) {
          // Leaf added separately (custom pose)
        } else if (d.double) {
          const hw = (dEnd - dStart - 0.08) / 2;
          addIntDoorLeaf(x0 + ux * (dStart + 0.036), 0.02, z0 + uz * (dStart + 0.036), hw, doorH - 0.04, ang, d.swing * 0.25);
          addIntDoorLeaf(x0 + ux * (dEnd - 0.036), 0.02, z0 + uz * (dEnd - 0.036), hw, doorH - 0.04, ang + Math.PI, -d.swing * 0.25);
        } else {
          const leafW = dEnd - dStart - 0.075;
          const hingeU = d.hingeRight ? dEnd - 0.036 : dStart + 0.036;
          const baseA = d.hingeRight ? ang + Math.PI : ang;
          const swingA = (d.swing || 1) * (d.openAngle ?? 0.65);
          addIntDoorLeaf(x0 + ux * hingeU, 0.02, z0 + uz * hingeU, leafW, doorH - 0.04, baseA, swingA, d.view);
        }
        cur = dEnd;
      }
      // Trailing solid wall segment
      if (len - cur > 0.04) {
        const segLen = len - cur;
        const mid = cur + segLen / 2;
        const m = new THREE.Mesh(new THREE.BoxGeometry(segLen, h, 0.11), matInteriorWall);
        m.position.set(x0 + ux * mid, h / 2, z0 + uz * mid);
        m.rotation.y = ang;
        m.receiveShadow = true;
        group.add(m);
      }
    };

    // =========================================================
    // EXACT PD26221-05 FLOOR PLAN INTERNAL WALLS & DOORS (MILLIMETER-ACCURATE!)
    // =========================================================

    // SE bedroom/utility wing dividing walls (z = -4.00 .. -0.22):
    addIntWall(3.59, -4.00, 3.59, -0.22); // Master (3400) | Bed 2 (3000)
    addIntWall(6.68, -4.00, 6.68, -0.22); // Bed 2 (3000)  | Bed 3 (3000)
    addIntWall(9.77, -4.00, 9.77, -0.22); // Bed 3 (3000)  | Utility/WIP (3260)

    // Both pantry openings share a finished edge at the SE wall and a clear 870 mm path.
    const pantrySouth = -0.22, pantryClear = 0.87;
    const pantryNorth = pantrySouth - pantryClear;

    {
      // Continue the same rake as the exterior wall tops across the room
      // and through the Hall/Entry join, with no independent vertical offset.
      const partitionTop = mainWallTopY;
      const rWall = new THREE.Shape();
      rWall.moveTo(-pantryNorth, 0);
      rWall.lineTo(4.05, 0);
      rWall.lineTo(4.05, partitionTop(-4.05));
      // Flush plaster return in place of Door 12. No projecting jambs in the passage.
      rWall.lineTo(-pantrySouth, partitionTop(pantrySouth));
      rWall.lineTo(-pantrySouth, 2.08);
      rWall.lineTo(-pantryNorth, 2.08);
      rWall.closePath();
      addExtrudedWall(rWall, 0.11, matInteriorWall, [13.10, 0, 0], Math.PI / 2);

      // Door 2 (1020W Cavity Sliding Door CSD next to Fridge — kept cleanly open/retracted into cavity at all times!)
      addBox(0.125, 2.08, 0.036, 13.15, 1.04, -4.07, matDoorJamb);
      addBox(0.125, 2.08, 0.036, 13.15, 1.04, -5.05, matDoorJamb);
      addBox(0.125, 0.036, 1.02, 13.15, 2.06, -4.56, matDoorJamb);
      // Close the solid wall segment between Door 2 north jamb (z=-5.05) and Entry wall (z=-6.29)
      addIntWall(13.15, -6.29, 13.15, -5.05, ceilH);

      // Fill header directly above Door 2 CSD (y = 2.06..ceilH, z = -4.05..-5.05) so there is zero empty gap!
      addBox(0.11, ceilH - 2.06, 1.02, 13.15, 2.06 + (ceilH - 2.06) / 2, -4.56, matInteriorWall);

      // Raked upper bulkhead (y = 2.55 up to cathedral ceiling) across Hall/Entry wall (z = -4.05..-6.29)
      const bh = new THREE.Shape();
      bh.moveTo(4.05, ceilH);
      bh.lineTo(6.29, ceilH);
      bh.lineTo(6.29, partitionTop(-6.29));
      bh.lineTo(4.05, partitionTop(-4.05));
      bh.closePath();
      addExtrudedWall(bh, 0.11, matInteriorWall, [13.10, 0, 0], Math.PI / 2);
    }

    // Master | Ensuite dividing wall + 600mm WIR privacy nib wall (z = -4.00, x = 0.22..2.44 per PD26221-05!)
    // Hides the entire 600mm deep bank of WIR shelves cleanly from the Master Bedroom!
    addIntWall(0.22, -4.00, 2.44, -4.00, ceilH, [
      { u: 0.48, w: 0.87, swing: 1, openAngle: 0.65, view: 'ensuite' }, // Door 8: hinged near SW outside wall, swings North into Ensuite!
    ]);

    // Hallway SE wall (z = -4.00, x = 3.59..13.15) with Doors 9 (Bed 2), 10 (Bed 3), 11 (Utility/WIP) & 14 (Store)
    addIntWall(3.59, -4.00, 13.15, -4.00, ceilH, [
      { u: 2.45, w: 0.87, swing: 1, hingeRight: true, openAngle: 0.65 }, // Door 9: Bed 2 (swings South into Bed 2)
      { u: 3.70, w: 0.87, swing: -1, openAngle: 0.65 },                  // Door 10: Bed 3 (swings South into Bed 3)
      { u: 7.26, w: 0.87, swing: 1, hingeRight: true, openAngle: 0.65 }, // Door 11: Utility/WIP (starts at end of CUP'D x=10.42, hinged East, swings South!)
      { u: 8.65, w: 1.24, double: true, swing: 0 },                      // Door 14: Hallway Store (x=11.62..12.86, 2/820)
    ]);

    // Utility / WIP internal walls per PD26221-05 (1700 | 90 | 1470 = 3260mm!):
    //  1) Hallway STORE enclosure walls (west wall x=11.48 & back wall z=-3.25 separating Store from Utility/WIP!)
    addIntWall(11.48, -4.00, 11.48, -3.25, ceilH); // Store west side wall
    addIntWall(11.48, -3.25, 13.10, -3.25, ceilH); // Store back wall behind Door 14
    // Laundry slider parks fully behind the nib on the laundry side.
    {
      const xw = 11.48, za = pantryNorth, zb = pantrySouth, headY = 2.10;
      addIntWall(xw, -3.25, xw, za, ceilH);
      addBox(0.11, ceilH - headY, zb - za, xw, headY + (ceilH - headY) / 2, (za + zb) / 2, matInteriorWall); // header
      const matSlider = new THREE.MeshStandardMaterial({ color: 0xd6cec0, roughness: 0.58 }); // bone, matches joinery
      const xLeaf = xw - 0.055 - 0.03;            // just proud of the nib's laundry face
      const leafW = (zb - za) + 0.05, leafH = 2.12;
      const leafZc = za - leafW / 2;
      addBox(0.035, leafH, leafW, xLeaf, 0.06 + leafH / 2, leafZc, matSlider);
      addBox(0.012, 0.30, 0.02, xLeaf - 0.024, 1.05, za - 0.06, matFrame);
      // Track spans the parked panel and opening, stopping at the exterior wall.
      const trackLength = leafW + pantryClear;
      addBox(0.03, 0.04, trackLength, xLeaf, 0.06 + leafH + 0.03, zb - trackLength / 2, matFrame);
    }

    // West end of Hallway (x = 3.59, z = -5.00..-4.00): ONE STRAIGHT LINE with Master|Bed 2 & WIR|Stair A!
    // DOOR 7 (870W Master/WIR entry): hinged NORTH, swings INSIDE WEST (-X) into Master/WIR (cos(-133°) < 0)!
    addIntWall(3.59, -5.00, 3.59, -4.00, ceilH, [
      { u: 0.50, w: 0.87, noLeaf: true },
    ]);
    // Door 7 held WIDE OPEN (~180°): hinged on the north jamb, leaf parked flat against the
    // WIR side of the x = 3.59 wall (face x = 3.535), running north z -4.90..-5.69. The WIR
    // east joinery now stops at z -5.80 so the space behind the open door is free.
    addIntDoorLeaf(3.535 - 0.022, 0.02, -4.90, 0.79, 2.04, Math.PI / 2, 0);

    // Hallway NW wall (z = -5.00, x = 4.88..13.15) — STAIR A (x = 3.59..4.88, 1200W) is OPEN to the Hallway!
    addIntWall(4.88, -5.00, 13.15, -5.00, ceilH, [
      { u: 1.385, w: 0.87, swing: -1, hingeRight: true, openAngle: 0.65 }, // Door 5: Main Bath — per PD26221-05 opening x≈5.85..6.69 (east of VANITY), hinged EAST so the leaf swings North and rests along the tub-side wall, clear of the vanity
      { u: 3.265, w: 0.87, swing: 1, openAngle: 0.65, view: 'powder' }, // Door 4: PWDR / WC (centered in 1080W room, swings North into PWDR)
      { u: 5.35, w: 0.87, swing: 1, openAngle: 0.65 },  // Door 3: Office / Bed 4 (swings North into Office)
    ]);

    // NW middle-row room dividers (z = -7.95 .. -5.00 / -4.00) per exact PD26221-05 & PD26221-07 dimensions:
    addIntWall(1.78, -7.95, 1.78, -4.00); // Ensuite (1590W) | WIR — SOLID wall (Door 8 is on Master south wall!)
    addIntWall(3.59, -7.95, 3.59, -5.00); // WIR | Stair A — EXACT STRAIGHT LINE with Master | Bed 2 (x = 3.59)!
    addIntWall(4.88, -7.95, 4.88, -5.00); // Stair A (1200W) | Main Bath (2590W)
    addIntWall(7.56, -7.95, 7.56, -5.00); // Main Bath       | PWDR / WC (1080W)
    // PWDR / WC | Office/Bed 4 per PD26221-05: the PWDR is L-shaped — a hand-basin nook
    // (x 8.73..9.41, z -5.835..-5.00) sits below the Office STORE, against the hall wall.
    addIntWall(8.73, -7.95, 8.73, -5.835);  // PWDR | Office STORE
    addIntWall(8.73, -5.835, 9.41, -5.835); // STORE end wall / nook ceiling-height wall
    addIntWall(9.41, -5.835, 9.41, -5.00);  // Nook | Office

    // Walk-In Wardrobe (WIR) straight 600mm deep west-wall SHELVES (x = 1.83..2.43, z = -7.90..-4.06 per PD26221-05!)
    // Tucked completely behind the z = -4.00 privacy nib wall (x = 1.78..2.44) so shelves are hidden from Master!
    // Fitted out per audit item 10: hanging zones on the west run + a 350mm east-wall run
    // (folded/shoes/hampers) stopping short of Door 7 (z -4.94..-4.07), ~750mm aisle.
    {
      const fl = 0.06;
      const matWIRCab = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xd6cec0, roughness: 0.58 }));
      const matRail = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.35, metalness: 0.7 });
      const garmentCols = [0xe9e4da, 0xcfc6b6, 0x9aa39a, 0x5f6b73, 0x2f3338, 0xb79f86, 0x7d6a58, 0xf4f1ea, 0x47505a];
      const garmentMats = garmentCols.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
      let seed = 91;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      const pick = () => garmentMats[Math.floor(rnd() * garmentMats.length)];
      // Hanging garments along a rail running in Z at height railY, centred at x = cx.
      const hang = (cx, railY, za, zb, minLen, maxLen) => {
        addBox(0.025, 0.025, zb - za, cx, railY, (za + zb) / 2, matRail);
        let z = za + 0.05;
        while (z < zb - 0.08) {
          const t = 0.035 + rnd() * 0.035, len = minLen + rnd() * (maxLen - minLen);
          addBox(0.46, len, t, cx, railY - 0.04 - len / 2, z + t / 2, pick());
          addBox(0.40, 0.012, 0.01, cx, railY - 0.03, z + t / 2, matWarmOak); // hanger
          z += t + 0.012 + rnd() * 0.02;
        }
      };
      // West run (x 1.835..2.435, 600 deep), z -7.90..-4.06, three zones:
      const wx = 2.135;
      addBox(0.58, 0.03, 3.84, wx, fl + 2.05, -5.98, matWarmOak);                 // Top shelf (full run)
      for (const z of [-7.90, -6.70, -5.50, -4.06]) addBox(0.58, 2.10, 0.02, wx, fl + 1.05, z, matWIRCab); // dividers
      // a) Double-hang (shirts / trousers): z -7.90..-6.70
      hang(wx, fl + 1.98, -7.88, -6.72, 0.80, 0.95);
      hang(wx, fl + 0.98, -7.88, -6.72, 0.70, 0.85);
      // b) Drawer bank + open shelves with folded stacks: z -6.70..-5.50
      addBox(0.56, 0.80, 1.18, wx, fl + 0.40, -6.10, matWIRCab);
      for (let i = 1; i < 4; i++) addBox(0.005, 0.006, 1.10, wx + 0.282, fl + i * 0.20, -6.10, matFrame); // drawer reveals
      for (const y of [1.20, 1.60]) addBox(0.56, 0.025, 1.18, wx, fl + y, -6.10, matWarmOak);
      for (const [y, n] of [[0.825, 4], [1.225, 4], [1.625, 4]]) {
        for (let i = 0; i < n; i++) {
          const h = 0.10 + rnd() * 0.12;
          addBox(0.34, h, 0.24, wx + 0.05, fl + y + h / 2, -6.55 + i * 0.29, pick());
        }
      }
      // c) Art / photo display space directly in front of Door 7 (z -5.50..-4.06) — no hanging clothes
      addBox(0.56, 0.80, 1.40, wx, fl + 0.40, -4.78, matWIRCab); // low credenza/drawer base
      for (let i = 1; i < 4; i++) addBox(0.005, 0.006, 1.30, wx + 0.282, fl + i * 0.20, -4.78, matFrame);
      // Pair of framed gallery photos / artworks on the back wall (x = 1.845, facing Door 7)
      const matMatboard = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.9 });
      const matArt1 = new THREE.MeshStandardMaterial({ color: 0x8a9a86, roughness: 0.7 });
      const matArt2 = new THREE.MeshStandardMaterial({ color: 0xc29b78, roughness: 0.7 });
      for (const [az, artMat] of [[-5.06, matArt1], [-4.50, matArt2]]) {
        addBox(0.022, 0.74, 0.48, 1.848, fl + 1.44, az, matFrame);      // outer frame
        addBox(0.010, 0.66, 0.40, 1.856, fl + 1.44, az, matMatboard);   // matboard
        addBox(0.006, 0.48, 0.26, 1.861, fl + 1.44, az, artMat);        // artwork
      }

      // East run (x 3.185..3.535, 350 deep), z -7.90..-5.80: shelves, shoes, one hamper.
      // Stops at -5.80 so Door 7 can swing fully open and park flat against this wall.
      const ex = 3.36, eza = -7.90, ezb = -5.80, ezm = (eza + ezb) / 2, elen = ezb - eza;
      addBox(0.35, 2.10, 0.02, ex, fl + 1.05, ezb, matWIRCab);                    // end panel (toward Door 7)
      addBox(0.35, 0.03, elen, ex, fl + 2.05, ezm, matWarmOak);
      for (const y of [1.30, 1.65]) addBox(0.33, 0.025, elen, ex, fl + y, ezm, matWarmOak);
      for (const y of [1.325, 1.675]) {
        for (let i = 0; eza + 0.25 + i * 0.44 + 0.15 < ezb; i++) {
          const h = 0.08 + rnd() * 0.14;
          addBox(0.26, h, 0.30, ex + 0.02, fl + y + h / 2, eza + 0.25 + i * 0.44, pick());
        }
      }
      // Shoe shelves (three tiers) over the north 1.6m
      for (const y of [0.10, 0.36, 0.62]) addBox(0.33, 0.02, 1.60, ex, fl + y, eza + 0.80, matWarmOak);
      for (const y of [0.11, 0.37]) {
        for (let i = 0; i < 6; i++) {
          const m = pick();
          addBox(0.26, 0.10, 0.09, ex - 0.02, fl + y + 0.05, eza + 0.10 + i * 0.26, m);
          addBox(0.26, 0.10, 0.09, ex - 0.02, fl + y + 0.05, eza + 0.20 + i * 0.26, m);
        }
      }
      // Single pull-out laundry hamper (z -6.30..-5.80)
      addBox(0.34, 0.80, 0.49, ex, fl + 0.40, -6.055, matWIRCab);
      addBox(0.006, 0.02, 0.18, ex - 0.175, fl + 0.70, -6.055, matFrame); // handle
      // Full-length mirror on the north end wall between the runs
      addBox(0.58, 1.73, 0.008, 2.80, fl + 1.15, -7.924, matFrame);
      addBox(0.55, 1.70, 0.008, 2.80, fl + 1.15, -7.918,
        new THREE.MeshStandardMaterial({ color: 0xdfe6ea, roughness: 0.05, metalness: 0.9 }));
      // (WIR downlights come from the PD26221-16 lighting layout.)
    }

    // Bedroom 4 / Office built-in WARDROBE along west wall (x = 8.78..9.38, z = -7.90..-5.89, 2010mm W x 2150mm H x 600mm D)
    // Sliding doors with top track, centre reveal & slim matte-black vertical pulls facing +X into Bedroom 4 / Office
    {
      const robeGroup = new THREE.Group();
      robeGroup.name = 'Bed_4_Wardrobe';
      const rx = 9.08, rf = 9.38, rz = -6.895, rw = 2.01, rh = 2.15, rd = 0.60;
      addBox(rd, rh, rw, rx, 0.06 + rh / 2, rz, matJapandiCab, true, true, robeGroup);
      // Sliding door centre reveal + top & bottom tracks + 2 vertical matte-black pulls
      addBox(0.012, rh - 0.06, 0.006, rf + 0.006, 0.06 + rh / 2, rz, matFrame, false, false, robeGroup);
      addBox(0.012, 0.010, rw - 0.02, rf + 0.006, 0.06 + rh - 0.02, rz, matFrame, false, false, robeGroup);
      addBox(0.012, 0.010, rw - 0.02, rf + 0.006, 0.06 + 0.015, rz, matFrame, false, false, robeGroup);
      for (const pz of [rz - rw / 2 + 0.09, rz + rw / 2 - 0.09]) {
        addBox(0.020, 0.36, 0.018, rf + 0.014, 0.06 + 1.05, pz, matFrame, true, false, robeGroup);
      }
      group.add(robeGroup);
    }

    addEntryJoinery(group, matWarmOak, entryCeilH, warmSkyFill);

    // Entry Rectangle Mirror (640mm W x 1200mm H, slim matte-black frame) mounted on west entry wall above bench
    {
      const mirrorGroup = new THREE.Group();
      mirrorGroup.name = 'Entry_Rectangle_Mirror';
      const mx = 13.212, my = 1.42, mz = -5.45;
      const mw = 0.64, mh = 1.20, frameT = 0.014, frameD = 0.028;
      const matMirrorGlass = new THREE.MeshPhysicalMaterial({
        color: 0xdce4ea,
        metalness: 0.94,
        roughness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.6,
      });
      const matMirrorFrame = new THREE.MeshStandardMaterial({ color: 0x242321, roughness: 0.58, metalness: 0.29 });

      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.010, mh - frameT * 2, mw - frameT * 2), matMirrorGlass);
      glass.name = 'Entry mirror glass';
      glass.position.set(mx + 0.010, my, mz);
      mirrorGroup.add(glass);

      // 4 slim matte-black rectangular frame rails
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(frameD, frameT, mw), matMirrorFrame);
      topBar.position.set(mx + frameD / 2, my + mh / 2 - frameT / 2, mz);
      topBar.castShadow = true;
      mirrorGroup.add(topBar);
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(frameD, frameT, mw), matMirrorFrame);
      botBar.position.set(mx + frameD / 2, my - mh / 2 + frameT / 2, mz);
      botBar.castShadow = true;
      mirrorGroup.add(botBar);
      const northBar = new THREE.Mesh(new THREE.BoxGeometry(frameD, mh, frameT), matMirrorFrame);
      northBar.position.set(mx + frameD / 2, my, mz - mw / 2 + frameT / 2);
      northBar.castShadow = true;
      mirrorGroup.add(northBar);
      const southBar = new THREE.Mesh(new THREE.BoxGeometry(frameD, mh, frameT), matMirrorFrame);
      southBar.position.set(mx + frameD / 2, my, mz + mw / 2 - frameT / 2);
      southBar.castShadow = true;
      mirrorGroup.add(southBar);

      group.add(mirrorGroup);
    }

    // About Space Forte Wall Light with Yosh Camilla Glass (Ø120mm x 120mm ribbed champagne glass, Ø60mm matte-black base & brass collar)
    // Mounted on the west entry wall right beside the rectangular mirror above the drop-zone bench
    {
      const forteEntry = new THREE.Group();
      forteEntry.name = 'Entry_Forte_Camilla_Wall_Light';
      const fx = 13.205, fy = 1.62, fz = -5.94;
      forteEntry.position.set(fx, fy, fz);
      forteEntry.rotation.y = -Math.PI / 2; // local -Z projects straight out (+X) into the entry foyer

      const matForteBase = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.42, metalness: 0.50 });
      const matForteBrass = new THREE.MeshStandardMaterial({ color: 0xc3a371, roughness: 0.41, metalness: 0.82 });
      const matForteGlass = new THREE.MeshStandardMaterial({
        color: 0xe6cca4,
        emissive: 0xffd29a,
        emissiveIntensity: 0.36,
        roughness: 0.16,
        metalness: 0.05,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        side: THREE.DoubleSide,
        envMapIntensity: 1.4,
      });
      const matForteBulb = new THREE.MeshStandardMaterial({
        color: 0xfff5e0,
        emissive: 0xffdeb1,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      });
      lighting?.onMoodChange?.((mood) => {
        matForteGlass.emissiveIntensity = mood === 'dusk' ? 0.72 : mood === 'golden' ? 0.36 : 0.08;
        matForteBulb.emissiveIntensity = mood === 'dusk' ? 3.0 : mood === 'golden' ? 2.2 : 0.35;
      });

      // Forte circular matte-black wall base (Ø60mm x 22mm) + screw-on brushed-brass collar
      const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.022, 24), matForteBase);
      bp.rotation.x = Math.PI / 2;
      bp.position.z = -0.011;
      bp.castShadow = true;
      forteEntry.add(bp);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 0.020, 20), matForteBrass);
      collar.rotation.x = Math.PI / 2;
      collar.position.z = -0.030;
      collar.castShadow = true;
      forteEntry.add(collar);

      // Warm glowing bulb inside the screw-on Yosh Camilla ribbed glass dome
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), matForteBulb);
      bulb.position.z = -0.078;
      forteEntry.add(bulb);

      // Yosh Camilla Ø120mm x 120mm ribbed champagne glass dome
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.060, 28, 18), matForteGlass);
      dome.scale.set(1.0, 1.0, 1.05);
      dome.position.z = -0.095;
      forteEntry.add(dome);

      for (let r = 0; r < 16; r++) {
        const ang = (r / 16) * Math.PI * 2;
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.0032, 6, 20, Math.PI), matForteGlass);
        rib.rotation.y = Math.PI / 2;
        rib.rotation.x = ang;
        rib.position.z = -0.095;
        forteEntry.add(rib);
      }

      group.add(forteEntry);
      lighting?.addWarmLight([fx + 0.18, fy, fz], 1.35, 2.8, 0xffcf98);
    }

    // Door 6 (870W internal Garage entry door @ x=4.24, z=-8.04) + Stair A (x=3.59..4.88) starting closer to Hallway
    addBox(0.036, 2.08, 0.24, 3.80, 0.56 + 1.04, -8.04, matDoorJamb);
    addBox(0.036, 2.08, 0.24, 4.67, 0.56 + 1.04, -8.04, matDoorJamb);
    addBox(0.87, 0.036, 0.24, 4.24, 0.56 + 2.06, -8.04, matDoorJamb);
    addIntDoorLeaf(3.82, 0.58, -7.94, 0.79, 2.04, 0, -0.70); // Hinged West, swings South (+Z) onto flat top landing!
    for (let s = 0; s < 3; s++) {
      const sh = (s + 1) * 0.187;
      worldFloorUV(addBox(1.18, sh, 0.28, 4.24, sh / 2, -5.45 - s * 0.28, matBlackbuttFloor));
    }
    // Flat +0.56m oak top landing between Stair A top step (z=-6.15) and Door 6 (z=-7.95)
    worldFloorUV(addBox(1.18, 0.56, 1.80, 4.24, 0.28, -7.05, matBlackbuttFloor));

    // Wall-mounted 65" TV + low oak console under the high window W9 (z = -6.44, x = 17.55) facing into Living room!
    const matTVScreen = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.15, metalness: 0.45 });
    addBox(1.48, 0.85, 0.05, 17.55, 1.32, -6.43, matTVScreen); // 65" wall-mounted TV right under W9 (sill 2.25m)
    palkaWash(group,lighting);

    // About Space Palka V2 LED Wall Lights: White aluminium (len x 15H x 80D) + 3000K warm LED glow
    {
      const matPalkaWhite = new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.35, metalness: 0.15 });
      const matPalkaLED = new THREE.MeshStandardMaterial({
        color: 0xfff3de, emissive: 0xffc680, emissiveIntensity: 1.5, roughness: 0.25,
      });
      const palkaLights = [];
      const addPalka = (x, y, z, len, dirZ = 1, withLight = false) => {
        addBox(len, 0.015, 0.080, x, y, z + dirZ * 0.040, matPalkaWhite);              // 15mm H x 80mm D white aluminium blade
        addBox(len - 0.02, 0.005, 0.055, x, y + 0.009, z + dirZ * 0.036, matPalkaLED); // top indirect LED
        addBox(len - 0.02, 0.005, 0.055, x, y - 0.009, z + dirZ * 0.036, matPalkaLED); // bottom indirect LED
        if (withLight) {
          const pl = new THREE.PointLight(0xffc684, 0.65, 4.5, 2);
          pl.position.set(x, y, z + dirZ * 0.35);
          group.add(pl);
          palkaLights.push(pl);
        }
      };
      // Living TV wall: 2x Palka 400 aligned with top of W9 window (y = 2.75m), 30cm outside W9 frame (x = 16.20 & 18.91)
      addPalka(16.20, 2.75, -6.445, 0.40, 1, false);
      addPalka(18.91, 2.75, -6.445, 0.40, 1, false);

      lighting?.onMoodChange?.((mood) => {
        const mult = mood === 'dusk' ? 1.8 : mood === 'golden' ? 1.0 : 0.2;
        matPalkaLED.emissiveIntensity = mood === 'dusk' ? 2.2 : mood === 'golden' ? 1.4 : 0.25;
        for (const pl of palkaLights) pl.intensity = 0.65 * mult;
      });
    }

    // 1500 x 900mm dining table for four, long side to the window wall, at x=18.45, z=-2.05 (under the raffia pendant), clear of
    // the W1 sliding door opening (x=15.85..17.35) so you can walk straight onto the deck.
    // Japandi pale white-oak / ash dining table: matte, continuous straight grain (no plank
    // joints), soft rounded edges, no apron, four legs outside the chairs.
    // Cooler and paler than the honey floor so it still reads as furniture.
    const matDiningTimber = warmSkyFill((() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#d8c8b0';
      ctx.fillRect(0, 0, 128, 512);
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 70; i++) {
        const x = rnd() * 128;
        const light = rnd() > 0.5;
        ctx.strokeStyle = light
          ? `rgba(240,232,218,${0.10 + rnd() * 0.14})`
          : `rgba(150,128,100,${0.08 + rnd() * 0.12})`;
        ctx.lineWidth = 0.6 + rnd() * 2.2;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        for (let y = 0; y <= 512; y += 32) ctx.lineTo(x + Math.sin(y * 0.012 + i) * (1 + rnd() * 2), y);
        ctx.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, metalness: 0.0 });
    })());
    const diningOak = matDiningTimber.clone();
    diningOak.color.setHex(0xc19a70);
    diningOak.roughness = 0.56;
    mediaWall(group, diningOak);
    furnishDining(group, diningOak);
    group.userData.updateDiningClock = addDiningClock(group, diningOak);
    styleKitchen(group);
    const addRounded = (w, h, d, r, x, y, z) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), diningOak);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
      return m;
    };
    // 40mm top, surface 750mm above the finished floor (y 0.06), grain along the length.
    addRounded(0.90, 0.04, 1.50, 0.016, 18.45, 0.79, -2.05).name = 'Dining_Table_Top';
    for (const lx of [-0.37, 0.37]) {
      for (const lz of [-0.67, 0.67]) addRounded(0.07, 0.71, 0.07, 0.008, 18.45 + lx, 0.06 + 0.355, -2.05 + lz);
    }
    // =========================================================
    // KITCHEN, UTILITY/WIP, BATH, PWDR & ENSUITE FIXTURES (PD26221-05)
    // =========================================================
    const matCeramic = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.22, metalness: 0.05, envMapIntensity: 0.35 }));
    const matWarmStone = new THREE.MeshStandardMaterial({ color: 0xbdb3a2, roughness: 0.44, metalness: 0.04 });
    const matStainless = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xbcc4cc, roughness: 0.24, metalness: 0.85 }));
    const matNickel = new THREE.MeshStandardMaterial({ color: 0xc8c5be, roughness: 0.32, metalness: 0.9 });
    const matApplianceDark = new THREE.MeshStandardMaterial({ color: 0x25282d, roughness: 0.28, metalness: 0.55 });
    const matShowerGlass = new THREE.MeshPhysicalMaterial({
      color: 0xb8e0ee, roughness: 0.06, metalness: 0.08, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.FrontSide,
    });

    // --- 1) KITCHEN (x = 13.15..15.85, z = -4.00..-0.22) — exact PD26221-05 dimensions & 1.0m W x 0.65m D FR alcove! ---
    // Kitchen joinery finishes (owner selection):
    //   base cabinets + fridge tall housing: polytec Manor Oak (Woodmatt woodgrain, approximated)
    //   overhead cabinets: polytec Agave (solid; polytec RGB 149,151,148)
    const matManorOak = (() => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#a88a6c'; // natural mid oak, less orange
      ctx.fillRect(0, 0, 256, 512);
      let seed = 515;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      for (let i = 0; i < 110; i++) {   // fine straight vertical oak grain
        const x = rnd() * 256, light = rnd() > 0.5;
        ctx.strokeStyle = light ? `rgba(196,172,142,${0.10 + rnd() * 0.18})` : `rgba(110,86,64,${0.10 + rnd() * 0.20})`;
        ctx.lineWidth = 0.5 + rnd() * 1.8;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        for (let y = 0; y <= 512; y += 32) ctx.lineTo(x + Math.sin(y * 0.01 + i) * (0.6 + rnd()), y);
        ctx.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return warmSkyFill(new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, metalness: 0.0, envMapIntensity: 0.35 }));
    })();
    // Agave is a cool grey-green: compensate for the warm 2700K interior fill so it doesn't read beige.
    const matAgave = new THREE.MeshStandardMaterial({ color: 0x8a9690, roughness: 0.7, metalness: 0.0, envMapIntensity: 0.5 });

    // Fridge housing as JOINERY (replaces the plaster wing wall + bulkhead): a slim 25mm
    // bone end panel on the north side and a two-door cupboard above the fridge, topping
    // out in line with the rangehood cupboards (y 2.25) so the run reads as one piece.
    {
      const panelT = 0.025, x0 = 13.19, x1 = 13.87, top = 2.25;
      const xm = (x0 + x1) / 2, dep = x1 - x0;
      addBox(dep, top - 0.06, panelT, xm, 0.06 + (top - 0.06) / 2, -3.94 - 0.005 - panelT / 2, matManorOak); // end panel
      // Over-fridge cupboard: z -3.94..-2.92 (fridge 1.0m + 20mm), y 1.96..2.25
      const cz0 = -3.94, cz1 = -2.92, cy0 = 1.96, czm = (cz0 + cz1) / 2, cw = cz1 - cz0;
      addBox(dep, top - cy0, cw, xm, (cy0 + top) / 2, czm, matManorOak);
      for (const off of [-cw / 4, cw / 4]) {                       // two flush doors with centre reveal
        addBox(0.018, top - cy0 - 0.01, cw / 2 - 0.006, x1 + 0.009, (cy0 + top) / 2, czm + off, matManorOak);
      }
      addBox(0.004, top - cy0 - 0.02, 0.004, x1 + 0.019, (cy0 + top) / 2, czm, matFrame); // reveal line
    }
    // Fridge (FR): 1.00m wide (Z) x 0.65m deep (X) x 1.88m high, tucked neatly inside alcove facing East!
    addBox(0.65, 1.88, 1.00, 13.525, 0.94, -3.44, matApplianceDark);
    addBox(0.02, 1.82, 0.02, 13.86, 0.94, -3.44, matStainless); // French door center seam
    // Three 600 mm modules leave 20 mm between the stone edge and pantry passage.
    addBox(0.60, 0.92, 1.80, 13.50, 0.46, -2.02, matManorOak);
    // Brushed brass hardware for all kitchen cabinets (owner)
    const matBrass = new THREE.MeshStandardMaterial({ color: 0xc19a5b, roughness: 0.38, metalness: 0.9 });
    // Drawer banks flank the centred oven.
    {
      const fx = 13.80 + 0.009, fy0 = 0.18, fy1 = 0.90;
      const mods = [
        { z0: -2.92, z1: -2.32, type: 'drawers3' },
        { z0: -2.32, z1: -1.72, type: 'oven' },
        { z0: -1.72, z1: -1.12, type: 'drawers2' },
      ];
      const matOvenGlass = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.12, metalness: 0.4 });
      for (const m of mods) {
        const w = m.z1 - m.z0 - 0.004, zm = (m.z0 + m.z1) / 2;
        const drawerStack = (hs) => {
          let y = fy1;
          for (const hh of hs) {
            addBox(0.018, hh - 0.004, w, fx, y - hh / 2, zm, matManorOak);
            addBox(0.02, 0.012, 0.32, fx + 0.014, y - 0.045, zm, matNickel);
            y -= hh;
          }
        };
        if (m.type === 'drawers3') drawerStack([0.20, 0.25, 0.27]);
        else if (m.type === 'drawers2') drawerStack([0.36, 0.36]);
        else {
          addBox(0.018, 0.10, w, fx, fy1 - 0.05, zm, matManorOak);                    // drawer/filler above oven
          addBox(0.022, 0.595, 0.595, fx + 0.002, fy1 - 0.10 - 0.2975, zm, matOvenGlass); // oven door (black glass)
          addBox(0.02, 0.06, 0.40, fx + 0.014, fy1 - 0.14, zm, matApplianceDark);     // control strip
          addBox(0.025, 0.014, 0.46, fx + 0.03, fy1 - 0.20, zm, matStainless);        // oven handle
          addBox(0.018, fy1 - 0.10 - 0.595 - fy0, w, fx, fy0 + (fy1 - 0.10 - 0.595 - fy0) / 2, zm, matManorOak); // lower filler
        }
      }
      addBox(0.02, fy0 - 0.06, 1.78, fx - 0.03, 0.06 + (fy0 - 0.06) / 2, -2.02, matFrame); // recessed kick
    }
    // Caesarstone Dreamy Carrara benchtops (owner: ALL benchtops), 40mm — kitchen, peninsula,
    // pantry, laundry and vanity tops; patched so the sky fill doesn't turn the white top blue.
    const makeMarble = (contrast = 1) => {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f4efe5';
      ctx.fillRect(0, 0, 512, 512);
      let seed = 2027;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      for (let i = 0; i < 14; i++) {                 // soft cloudy base variation
        const x = rnd() * 512, y = rnd() * 512, r = 60 + rnd() * 140;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(209,197,181,0.5)');   // Dreamy Carrara: diffuse warm-grey clouding
        g.addColorStop(1, 'rgba(209,197,181,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 512, 512);
      }
      // Natural veining: a few soft, blurred main veins running diagonally, each with
      // thin hairline branches; low contrast warm-grey so it reads as stone, not lines.
      const vein = (x, y, ang, len, width, alpha, blur) => {
        ctx.save();
        ctx.filter = `blur(${blur}px)`;
        ctx.strokeStyle = `rgba(130,117,104,${alpha * contrast})`;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        let a = ang;
        for (let k = 0; k < len; k += 12) {
          a += (rnd() - 0.5) * 0.35;
          x += Math.cos(a) * 12; y += Math.sin(a) * 12;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      };
      for (let i = 0; i < 4; i++) {
        const x = rnd() * 512, y = rnd() * 512, a = 0.6 + rnd() * 0.5;
        vein(x - 300, y - 300, a, 900, 5 + rnd() * 5, 0.10, 3);     // soft halo
        vein(x - 300, y - 300, a, 900, 1.2 + rnd() * 1.2, 0.35, 0.6); // main vein
        for (let j = 0; j < 3; j++) {
          vein(x + (rnd() - 0.5) * 200, y + (rnd() - 0.5) * 200, a + (rnd() - 0.5) * 0.9, 120 + rnd() * 200, 0.6, 0.22, 0.4);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      return warmSkyFill(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32, metalness: 0.0, envMapIntensity: 0.52 }));
    };
    const matMarble = makeMarble();
    addBox(0.62, 0.04, 1.82, 13.50, 0.94, -2.02, matMarble); // surface 900mm above the finished floor (y 0.06)
    addBox(0.48, 0.018, 0.62, 13.52, 0.975, -2.02, matApplianceDark); // 600mm Induction Hotplate (H/P), centred on the counter
    // PD26221-16 Rev04 marks R/H over H/P on the overhead cupboard run.
    // Model an integrated stainless hood; the appliance dimensions are indicative.
    const hoodZ = -2.02;
    // Light on the kitchen plaster, between the benchtop and overheads.
    const stripWash = concealedStripWash(lighting);
    const splash = new THREE.Mesh(new THREE.PlaneGeometry(1.80, 0.73), stripWash);
    splash.rotation.y = Math.PI / 2;
    splash.position.set(13.212, 0.96 + 0.73 / 2, hoodZ);
    group.add(splash);
    addBox(0.38, 0.56, 1.80, 13.40, 1.97, hoodZ, matAgave);
    // Three flush handleless doors (owner); the integrated hood sits under the middle one.
    for (const offset of [-0.60, 0, 0.60]) {
      addBox(0.018, 0.56, 0.594, 13.599, 1.97, hoodZ + offset, matAgave);
    }
    const hood = addBox(0.47, 0.025, 0.70, 13.445, 1.6775, hoodZ, matStainless);
    hood.name = 'Kitchen_Range_Hood';
    for (const offset of [-0.155, 0.155]) {
      addBox(0.34, 0.008, 0.285, 13.46, 1.664, hoodZ + offset, matApplianceDark);
      for (let rib = -2; rib <= 2; rib++) {
        addBox(0.32, 0.006, 0.009, 13.46, 1.659, hoodZ + offset + rib * 0.05, matStainless);
      }
    }
    // Kitchen Peninsula / Breakfast Bar (B'BAR) flush against SE wall (z = -0.22..-2.95, 2.73m L x 0.92m D, 1.12m galley clearance!)
    const sinkZ = -1.23;
    // Peninsula: Manor Oak base cabinetry with fronts on the galley side + marble top with a
    // WATERFALL end down to the floor at the open (north) end and against the SE wall.
    {
      const zA = -3.21, zB = -0.22, zm = (zA + zB) / 2, len = zB - zA; // 2990mm long (owner)
      addPeninsula(group, matMarble, matStainless, matManorOak, zA, zB, sinkZ, stripWash);
      // Galley-side fronts (face x = 14.91): drawers | integrated D/W | sink doors | drawers
      const fx = 14.91 - 0.009, fy0 = 0.18, fy1 = 0.90, mods = [
        { z0: zA + 0.04, z1: -2.27, type: 'drawers' },
        { z0: -2.27, z1: -1.67, type: 'dw' },
        { z0: -1.67, z1: -0.79, type: 'doors' },
        { z0: -0.79, z1: zB - 0.04, type: 'drawers' },
      ];
      const matHandle = matNickel; // brushed nickel
      for (const m of mods) {
        const w = m.z1 - m.z0 - 0.004, mz = (m.z0 + m.z1) / 2;
        if (m.type === 'drawers') {
          const hs = [0.20, 0.25, 0.27];
          let y = fy1;
          for (const hh of hs) {
            addBox(0.018, hh - 0.004, w, fx, y - hh / 2, mz, matManorOak);
            addBox(0.02, 0.012, Math.min(0.32, w * 0.6), fx - 0.012, y - 0.045, mz, matHandle);
            y -= hh;
          }
        } else if (m.type === 'dw') {
          addBox(0.018, fy1 - fy0 - 0.004, w, fx, (fy0 + fy1) / 2, mz, matManorOak);   // integrated panel
          addBox(0.02, 0.012, Math.min(0.32, w * 0.6), fx - 0.012, fy1 - 0.045, mz, matHandle);
        } else {
          for (const s of [-1, 1]) {
            addBox(0.018, fy1 - fy0 - 0.004, w / 2 - 0.003, fx, (fy0 + fy1) / 2, mz + s * w / 4, matManorOak);
            addBox(0.02, 0.18, 0.012, fx - 0.012, fy1 - 0.14, mz + s * 0.04, matHandle);
          }
        }
      }
    }
    {
      const sz = sinkZ, top = 0.96;
      // Brushed nickel gooseneck mixer on the bar side of the sink
      const tapX = 15.48;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.06, 20), matNickel);
      base.position.set(tapX, top + 0.03, sz);
      group.add(base);
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.30, 16), matNickel);
      riser.position.set(tapX, top + 0.21, sz);
      group.add(riser);
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.013, 12, 24, Math.PI), matNickel);
      arc.position.set(tapX - 0.09, top + 0.36, sz);
      group.add(arc);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.09, 16), matNickel);
      spout.position.set(tapX - 0.18, top + 0.315, sz);
      group.add(spout);
      addBox(0.012, 0.012, 0.06, tapX, top + 0.14, sz + 0.03, matNickel);  // side lever
    }
    // 3 oak and black steel stools part-tucked under the B'BAR overhang, seats 650 mm above the floor
    addBarStools(group, diningOak, matFrame, 15.78, [[-0.95, 0.05], [-1.60, -0.03], [-2.25, -0.08]]);

    // --- 2) UTILITY / WIP (x = 9.77..13.10, z = -4.00..-0.22 — exact 1700 | 90 | 1470 layout!) ---
    // West wall: Tall CUP'D (z = -3.90..-2.80, Door 11 starts right beside its east edge!) + Laundry Bench + W/M + Trough (TR)
    // 3-door tall cabinet (polytec Manor Oak) from the bench end to the hall wall: z -3.90..-2.245
    {
      const tz0 = -3.90, tz1 = -2.245, tw = tz1 - tz0, th = 2.15, xf = 10.41;
      addBox(0.58, th, tw, 10.12, th / 2, (tz0 + tz1) / 2, matManorOak);
      for (let i = 0; i < 3; i++) {
        const dz = tz0 + tw * (i + 0.5) / 3;
        addBox(0.018, th - 0.12, tw / 3 - 0.006, xf + 0.009, 0.10 + (th - 0.12) / 2, dz, matManorOak);
        addBox(0.02, 0.30, 0.012, xf + 0.024, 1.00, dz + (i === 2 ? -1 : 1) * (tw / 6 - 0.05), matFrame); // pull
      }
    }
    // Under-bench layout from the WINDOW end (z -0.245) going north (owner):
    //   washing machine | trough sink over a cupboard door | dryer | end cupboard
    {
      const xb = 9.825, xf = 10.425, fy = 0.06, benchH = 0.87;        // carcass to underside of top
      const mods = [
        { z1: -0.245, z0: -0.845, type: 'wm' },
        { z1: -0.845, z0: -1.645, type: 'sink' },
        { z1: -1.645, z0: -2.245, type: 'dryer' },
      ];
      const matAppWhite = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xf1f1ef, roughness: 0.35, envMapIntensity: 0.4 }));
      const matDoorGlass = new THREE.MeshStandardMaterial({ color: 0x2a3035, roughness: 0.15, metalness: 0.3 });
      for (const m of mods) {
        const w = m.z1 - m.z0, zm = (m.z0 + m.z1) / 2;
        if (m.type === 'wm' || m.type === 'dryer') {
          const ah = 0.85, aw = w - 0.01;
          addBox(xf - xb - 0.02, ah, aw, (xb + xf) / 2 - 0.01, fy + ah / 2, zm, matAppWhite); // appliance body
          addBox(0.01, 0.10, aw - 0.02, xf - 0.025, fy + ah - 0.06, zm, matAppWhite);        // control strip
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(m.type === 'wm' ? 0.20 : 0.19, m.type === 'wm' ? 0.20 : 0.19, 0.03, 32), matApplianceDark);
          ring.rotation.z = Math.PI / 2;
          ring.position.set(xf - 0.02, fy + 0.40, zm);
          group.add(ring);
          const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.034, 32), matDoorGlass);
          glass.rotation.z = Math.PI / 2;
          glass.position.set(xf - 0.018, fy + 0.40, zm);
          group.add(glass);
        } else {
          addBox(xf - xb - 0.02, benchH - fy, w, (xb + xf) / 2 - 0.01, (fy + benchH) / 2, zm, matManorOak); // carcass
          addBox(0.018, benchH - fy - 0.10, w - 0.006, xf - 0.006, fy + 0.10 + (benchH - fy - 0.10) / 2, zm, matManorOak); // door
          addBox(0.02, 0.18, 0.012, xf + 0.008, benchH - 0.16, m.type === 'sink' ? m.z0 + 0.06 : m.z1 - 0.06, matFrame); // handle
        }
      }
      addBox(0.02, 0.10, 2.0, xf - 0.05, fy + 0.05, -1.245, matFrame); // kick
    }
    // Open overhead cabinet above the laundry bench (no doors), polytec Agave:
    // 350 deep x 0.75 high, z -2.75..-0.30, bottom at 1.50 (clear of trough tap + GPOs).
    {
      const xw = 9.825, d = 0.35, za = -2.245, zb = -0.30, yb = 1.50, yt = 2.25, t = 0.018;
      const xm = xw + d / 2, zm = (za + zb) / 2, len = zb - za;
      addBox(d, t, len, xm, yb + t / 2, zm, matAgave);                 // bottom
      addBox(d, t, len, xm, yt - t / 2, zm, matAgave);                 // top
      addBox(d, t, len - 2 * t, xm, (yb + yt) / 2, zm, matAgave);      // mid shelf
      for (const z of [za + t / 2, zb - t / 2, zm]) addBox(d, yt - yb, t, xm, (yb + yt) / 2, z, matAgave); // sides + centre divider
      addBox(0.008, yt - yb, len, xw + 0.004, (yb + yt) / 2, zm, matAgave); // back panel
    }
    addBox(0.62, 0.04, 2.0, 10.13, 0.93, -1.245, matMarble);         // 2000 laundry bench, Caesarstone Dreamy Carrara
    addBox(0.40, 0.02, 0.52, 10.13, 0.955, -1.245, matStainless);      // Laundry Trough / Sink (TR) — over the cupboard
    addBox(0.03, 0.24, 0.03, 9.90, 1.06, -1.245, matFrame);           // Matte-black trough tap
    // WIP Pantry: 2000mm cabinet (z = -3.25..-1.25) backed against nib wall east face (x = 11.535):
    // microwave drawer (650mm) | 3-drawer bank (700mm) | cupboard door (650mm) + 2 open oak shelves above
    {
      const xb = 11.535, d = 0.56, xf = xb + d, xm = (xb + xf) / 2;
      const z0 = -3.25, z1 = -1.25, zm = (z0 + z1) / 2, len = z1 - z0; // 2000mm
      const fy = 0.06, kickH = 0.10, cabT = 0.90, topT = 0.04;
      const pantryCab = matJapandiCab.clone();
      pantryCab.color.setHex(0xd3c4b2);
      const pullShadow = new THREE.MeshStandardMaterial({color:0x715847,roughness:0.85});
      const pantryStone = makeMarble(1.45);
      pantryStone.roughness = 0.39;
      // Carcass, kickboard & 2000mm Dreamy Carrara marble benchtop
      addBox(d - 0.02, cabT - fy - kickH, len, xm - 0.01, fy + kickH + (cabT - fy - kickH) / 2, zm, pantryCab);
      addBox(0.02, kickH, len, xf - 0.04, fy + kickH / 2, zm, matFrame);
      addBox(d + 0.02, topT, len + 0.02, xm + 0.01, cabT + topT / 2, zm, pantryStone);

      // Module 1: Microwave drawer (z = -3.25..-2.60) + lower pan drawer
      {
        const mz = -2.925, mw = 0.64;
        const matMicrowaveGlass = new THREE.MeshStandardMaterial({ color: 0x2a3035, roughness: 0.15, metalness: 0.3 });
        addBox(0.022, 0.36, mw, xf, fy + kickH + 0.36 + 0.18, mz, matApplianceDark); // microwave drawer fascia
        addBox(0.008, 0.20, mw - 0.08, xf + 0.010, fy + kickH + 0.54, mz, matMicrowaveGlass); // microwave glass window
        addBox(0.018, 0.014, mw - 0.12, xf + 0.018, fy + kickH + 0.68, mz, matStainless); // microwave handle
        addBox(0.018, 0.34, mw, xf, fy + kickH + 0.17, mz, pantryCab); // lower pan drawer
        addBox(0.006, 0.008, mw - 0.04, xf + 0.010, fy + kickH + 0.35, mz, matFrame);
      }
      // Module 2: 3-drawer bank (z = -2.60..-1.90)
      {
        const dz = -2.25, dw = 0.69, botY = fy + kickH, dh = (cabT - botY) / 3;
        for (let i = 0; i < 3; i++) {
          const cy = botY + (i + 0.5) * dh;
          addBox(0.018, dh - 0.008, dw, xf, cy, dz, pantryCab);
          addBox(0.009, 0.012, dw - 0.006, xf + 0.003, cy + dh/2 - 0.002, dz, pullShadow);
        }
      }
      // Module 3: Base cupboard door (z = -1.90..-1.25)
      {
        const cz = -1.575, cw = 0.64, botY = fy + kickH, ch = cabT - botY;
        addBox(0.018, ch - 0.008, cw, xf, botY + ch / 2, cz, pantryCab);
      }

      furnishPantry(group, diningOak, stripWash);

    }

    // --- WET-AREA TILES: Ensuite, Main Bath & PWDR floors + shower walls to 2.1m ---
    {
      const ensFloor = warmSkyFill(matWetTile.clone());
      const ensWall = warmSkyFill(matWetWallTile.clone());
      ensFloor.color.setHex(0xe2d4c0);
      ensWall.color.setHex(0xe6d4ba);
      const TILE = 1.2; // texture canvas = 2x2 600mm tiles
      const tileUV = (mesh) => {
        if (mesh.position.x < 1.78 || (mesh.position.x > 7.6 && mesh.position.x < 9.41)) mesh.material = mesh.material === matWetTile ? ensFloor : ensWall;
        const g = mesh.geometry, p = mesh.position;
        const pos = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i) + p.x, y = pos.getY(i) + p.y, z = pos.getZ(i) + p.z;
          const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
          if (ny > 0.5) uv.setXY(i, x / TILE, -z / TILE);
          else if (nx > 0.5) uv.setXY(i, z / TILE, y / TILE);
          else uv.setXY(i, x / TILE, y / TILE);
        }
        uv.needsUpdate = true;
      };
      const floorTile = (x0, x1, z0, z1) =>
        tileUV(addBox(x1 - x0, 0.012, z1 - z0, (x0 + x1) / 2, 0.066, (z0 + z1) / 2, matWetTile, false, true));
      floorTile(0.22, 1.78, -7.95, -4.00); // Ensuite
      floorTile(4.88, 7.56, -7.95, -5.00); // Main Bath
      floorTile(7.56, 8.73, -7.95, -5.00); // PWDR / WC
      floorTile(8.73, 9.41, -5.835, -5.00); // PWDR hand-basin nook
      floorTile(9.77, 11.48, -4.00, -0.22); // Laundry (west of the laundry|pantry slider)
      // Walk-in shower floors (replacing glossy white bases), raised 12mm to the screen line
      tileUV(addBox(1.20, 0.024, 1.00, 5.54, 0.072, -7.40, matWetTile, false, true)); // Main Bath
      tileUV(addBox(1.48, 0.024, 1.00, 0.98, 0.072, -7.40, matWetTile, false, true)); // Ensuite
      // (Wet-area downlights come from the PD26221-16 lighting layout.)

      // Wall tiling scheme: Main Bath & Ensuite tiled floor-to-ceiling; PWDR / WC floor tiled only (plaster walls).
      const t = 0.008, y0 = 0.072, FULL = ceilH;
      const wallTileX = (xFace, z0, z1, top = FULL, bot = y0) =>   // wall plane at constant x
        tileUV(addBox(t, top - bot, z1 - z0, xFace, (bot + top) / 2, (z0 + z1) / 2, matWetWallTile, false, true));
      const wallTileZ = (zFace, x0, x1, top = FULL, bot = y0) =>   // wall plane at constant z
        tileUV(addBox(x1 - x0, top - bot, t, (x0 + x1) / 2, (bot + top) / 2, zFace, matWetWallTile, false, true));

      // ENSUITE (x 0.22..1.725, z -7.93..-4.055) — full height
      wallTileZ(-7.926, 0.22, 1.725);              // NW wall (shower) — full
      wallTileX(1.721, -7.93, -4.055);             // East wall (shower, WC, vanity) — full
      wallTileX(0.224, -7.93, -6.76);              // SW wall in shower & up to W7 — full
      wallTileX(0.224, -6.76, -5.25, W7_SILL);     // SW wall below W7 sill
      wallTileX(0.224, -6.76, -5.25, FULL, W7_SILL + 0.60);  // SW wall above W7 head
      wallTileX(0.224, -5.25, -4.055);             // SW wall south of W7 — full
      wallTileZ(-4.059, 1.17, 1.725);              // South wall beside Door 8 — full

      // MAIN BATH (x 4.935..7.505, z -7.93..-5.055) — full height
      wallTileX(4.939, -7.93, -5.055);             // West wall (shower + vanity/mirror) — full
      wallTileZ(-7.926, 4.935, 7.505);             // NW wall (shower + behind tub) — full
      wallTileX(7.501, -7.93, -5.055);             // East wall beside tub — full
      wallTileZ(-5.059, 4.935, 5.80);              // Hall wall either side of Door 5 — full
      wallTileZ(-5.059, 6.73, 7.505);
    }

    // Helper: ABI Elysian Minimal Wall Basin Mixer & Spout Set in Brushed Nickel
    const addElysianMinimalWallSet = (wallX, dirX, z, y) => {
      // Cylindrical spout + round wall rose
      const spoutRose = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 20), matNickel);
      spoutRose.rotation.z = Math.PI / 2;
      spoutRose.position.set(wallX + dirX * 0.004, y, z);
      group.add(spoutRose);
      const spoutBar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.19, 16), matNickel);
      spoutBar.rotation.z = Math.PI / 2;
      spoutBar.position.set(wallX + dirX * 0.098, y, z);
      group.add(spoutBar);
      const spoutTip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 16), matNickel);
      spoutTip.position.set(wallX + dirX * 0.188, y - 0.010, z);
      group.add(spoutTip);
      // Separate minimal cylindrical mixer + round backplate beside spout
      const mz = z + 0.11;
      const mixRose = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 20), matNickel);
      mixRose.rotation.z = Math.PI / 2;
      mixRose.position.set(wallX + dirX * 0.004, y, mz);
      group.add(mixRose);
      const mixBody = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.048, 16), matNickel);
      mixBody.rotation.z = Math.PI / 2;
      mixBody.position.set(wallX + dirX * 0.026, y, mz);
      group.add(mixBody);
      const mixPin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.055, 12), matNickel);
      mixPin.position.set(wallX + dirX * 0.042, y + 0.032, mz);
      group.add(mixPin);
    };

    // Helper: Brushed Nickel Shower Arm 400mm & Rain Head + Rounded-Rectangle Hand Shower Set + Wall-Mounted Shelf (not niche)
    const addShowerCombo = (wallX, dirX, z) => {
      // 1) 400mm Shower Arm & Head Set (Brushed Nickel)
      const armY = 2.08;
      const armRose = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 20), matNickel);
      armRose.rotation.z = Math.PI / 2;
      armRose.position.set(wallX + dirX * 0.004, armY, z);
      group.add(armRose);
      const armBar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.40, 16), matNickel);
      armBar.rotation.z = Math.PI / 2;
      armBar.position.set(wallX + dirX * 0.20, armY, z);
      group.add(armBar);
      const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.04, 14), matNickel);
      drop.position.set(wallX + dirX * 0.40, armY - 0.018, z);
      group.add(drop);
      const rainHead = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.014, 24), matNickel);
      rainHead.position.set(wallX + dirX * 0.40, armY - 0.040, z);
      group.add(rainHead);

      // 2) Mixer + diverter (Brushed Nickel)
      const mixRose = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.010, 20), matNickel);
      mixRose.rotation.z = Math.PI / 2;
      mixRose.position.set(wallX + dirX * 0.005, 1.12, z);
      group.add(mixRose);
      const mixLever = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 12), matNickel);
      mixLever.position.set(wallX + dirX * 0.045, 1.145, z);
      group.add(mixLever);

      // 3) Rounded Rectangle Hand Shower Set (Brushed Nickel) — wall bracket at 1000mm height (no slide pole)
      const hz = z - 0.18, hy = 1.00;
      const wallOutlet = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.010, 16), matNickel);
      wallOutlet.rotation.z = Math.PI / 2;
      wallOutlet.position.set(wallX + dirX * 0.005, hy, hz);
      group.add(wallOutlet);
      addBox(0.044, 0.026, 0.026, wallX + dirX * 0.022, hy, hz, matNickel);       // wall cradle bracket
      const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.010, 0.14, 14), matNickel);
      wand.position.set(wallX + dirX * 0.052, hy + 0.04, hz);
      wand.rotation.z = -dirX * 0.16;
      group.add(wand);
      const rectHead = new THREE.Mesh(new RoundedBoxGeometry(0.020, 0.095, 0.056, 2, 0.012), matNickel);
      rectHead.position.set(wallX + dirX * 0.068, hy + 0.14, hz);
      rectHead.rotation.z = -dirX * 0.28;
      group.add(rectHead);
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(wallX + dirX * 0.042, hy - 0.03, hz),
        new THREE.Vector3(wallX + dirX * 0.065, hy - 0.26, hz + 0.05),
        new THREE.Vector3(wallX + dirX * 0.045, hy - 0.30, z - 0.05),
        new THREE.Vector3(wallX + dirX * 0.022, hy, hz),
      ]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 18, 0.008, 8, false), matNickel));

      // 4) Wall-mounted protruding shower shelf (NOT recessed niche) + brackets
      addBox(0.14, 0.032, 0.78, wallX + dirX * 0.07, 1.28, z, matWarmOak);
      for (const sz of [z - 0.26, z + 0.26]) {
        addBox(0.09, 0.018, 0.018, wallX + dirX * 0.045, 1.255, sz, matNickel);
      }
    };

    // Helper: About Space Habo IC4 IP65 (60mm dia, 24-degree beam, 3000K) recessed ceiling downlights (emissive trim/lens; room lit by single wet-room PointLight)
    const addHaboDownlights = (coords) => {
      const matHaboLens = new THREE.MeshStandardMaterial({
        color: 0xffeed6, emissive: 0xffc888, emissiveIntensity: 1.4, roughness: 0.2,
      });
      for (const [hx, hz] of coords) {
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.012, 32), matFrame);
        bezel.position.set(hx, ceilH - 0.006, hz);
        group.add(bezel);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.006, 24), matHaboLens);
        lens.position.set(hx, ceilH - 0.010, hz);
        group.add(lens);
      }
      lighting?.onMoodChange?.((mood) => {
        matHaboLens.emissiveIntensity = mood === 'dusk' ? 2.2 : mood === 'golden' ? 1.4 : 0.3;
      });
    };

    // --- 3) MAIN BATHROOM (x = 4.88..7.56, z = -7.95..-5.00) ---
    // Posh Solus Back-to-Corner Freestanding Bath 1500mm Left Corner White (1500L x 750W x 600H)
    // Back against East wall (x = 7.50), left end against North wall (z = -7.92), curved front-right (SW) corner
    {
      const bx1 = 7.50, bz0 = -7.92, bw = 0.75, bl = 1.50, bh = 0.60, baseY = 0.072;
      const bx0 = bx1 - bw, bz1 = bz0 + bl;
      const matBathWhite = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xf6f5f2, roughness: 0.22, metalness: 0.02, envMapIntensity: 0.35 }));
      const matBathInner = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.28, envMapIntensity: 0.3 }));

      const makeCornerBathShape = (x0, x1, z0, z1, rSW, rSE) => {
        const s = new THREE.Shape();
        // Shape XY maps to (x, -z) after rotateX(-Math.PI/2)
        s.moveTo(x0, -z0);
        s.lineTo(x1, -z0);
        s.lineTo(x1, -(z1 - rSE));
        s.quadraticCurveTo(x1, -z1, x1 - rSE, -z1);
        s.lineTo(x0 + rSW, -z1);
        s.quadraticCurveTo(x0, -z1, x0, -(z1 - rSW));
        s.closePath();
        return s;
      };

      const outerGeo = new THREE.ExtrudeGeometry(makeCornerBathShape(bx0, bx1, bz0, bz1, 0.36, 0.05), {
        depth: bh, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 24,
      });
      outerGeo.rotateX(-Math.PI / 2);
      const bathMesh = new THREE.Mesh(outerGeo, matBathWhite);
      bathMesh.position.y = baseY;
      bathMesh.castShadow = true;
      bathMesh.receiveShadow = true;
      group.add(bathMesh);

      // Recessed inner well + center waste
      const rim = 0.058;
      const innerGeo = new THREE.ExtrudeGeometry(
        makeCornerBathShape(bx0 + rim, bx1 - rim, bz0 + rim, bz1 - rim, 0.30, 0.04),
        { depth: 0.01, bevelEnabled: false, curveSegments: 20 }
      );
      innerGeo.rotateX(-Math.PI / 2);
      const bathWell = new THREE.Mesh(innerGeo, matBathInner);
      bathWell.position.y = baseY + bh - 0.016;
      group.add(bathWell);

      const bathWaste = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 20), matStainless);
      bathWaste.position.set(bx0 + bw / 2, baseY + bh - 0.004, bz0 + bl / 2);
      group.add(bathWaste);

      // Bathtub Elysian Minimal Mixer & Spout Set - Brushed Nickel on long bathtub wall (east wall x = 7.497), middle of tub (z = -7.17)
      addElysianMinimalWallSet(7.497, -1, -7.17, 0.85);
      // Towel holder (600mm Brushed Nickel rail) next to bathtub on east wall (z = -5.75, y = 1.05)
      {
        const tx = 7.495, tz = -5.75, ty = 1.05, tLen = 0.60, tProj = 0.075;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, tLen, 16), matNickel);
        bar.rotation.x = Math.PI / 2;
        bar.position.set(tx - tProj, ty, tz);
        group.add(bar);
        for (const dz of [-0.26, 0.26]) {
          const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.010, 16), matNickel);
          fl.rotation.z = Math.PI / 2;
          fl.position.set(tx - 0.005, ty, tz + dz);
          group.add(fl);
          addBox(tProj, 0.016, 0.016, tx - tProj / 2, ty, tz + dz, matNickel);
        }
      }
      // Robe/towel hook on back wall near bathtub/shower (1000mm from bathtub corner wall x = 6.50, 1400mm high)
      {
        const hx = 6.50, hy = 1.40, hz = -7.922;
        const hRose = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.010, 16), matNickel);
        hRose.rotation.x = Math.PI / 2;
        hRose.position.set(hx, hy, hz + 0.005);
        group.add(hRose);
        const hStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.048, 12), matNickel);
        hStem.rotation.x = Math.PI / 2;
        hStem.position.set(hx, hy, hz + 0.029);
        group.add(hStem);
        const hTip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.028, 12), matNickel);
        hTip.position.set(hx, hy + 0.010, hz + 0.050);
        group.add(hTip);
      }
    }
    // Walk-in shower (NW corner x = 4.94..6.14, z = -7.90..-6.90 -> 1.2m E-W x 1.0m N-S!) + framed glass screen + rain head!
    // Shower floor: same limestone tile, laid in WET-AREA TILES (falls to the strip drain)
    addBox(1.06, 0.008, 0.06, 5.54, 0.086, -7.82, matStainless);            // Linear stainless strip drain
    // FutureGlass Radius 1200mm Clear Frameless Shower Screen (1200W x 2000H, 10mm glass, curved top-outer corner)
    {
      const sw = 1.20, sh = 2.00, rTop = 0.24, yBot = 0.072;
      const gShape = new THREE.Shape();
      gShape.moveTo(0, 0);
      gShape.lineTo(sw, 0);
      gShape.lineTo(sw, sh - rTop);
      gShape.quadraticCurveTo(sw, sh, sw - rTop, sh);
      gShape.lineTo(0, sh);
      gShape.closePath();
      const glassGeo = new THREE.ExtrudeGeometry(gShape, { depth: 0.010, bevelEnabled: false, curveSegments: 24 });
      const radiusGlass = new THREE.Mesh(glassGeo, matShowerGlass);
      radiusGlass.position.set(4.94, yBot, -6.905);
      group.add(radiusGlass);
      // Minimal Brushed Nickel frameless wall & floor fixing clips
      for (const cy of [0.35, 1.75]) addBox(0.036, 0.055, 0.026, 4.958, yBot + cy, -6.90, matNickel);
      addBox(0.055, 0.024, 0.026, 5.95, yBot + 0.012, -6.90, matNickel);
    }
    // Brushed Nickel 400mm shower arm + rain head, rounded-rectangle hand shower & wall-mounted shelf
    addShowerCombo(4.94, 1, -7.40);
    // 2x About Space Habo downlights, 20cm from the back wall (owner)
    addHaboDownlights([[5.843, -7.72], [6.593, -7.72]]); // 900 from the left (shower head) wall face x=4.943, then 750 apart
    // Vanity along west wall (x = 4.943): ADP Glacier 1200 wall-hung vanity (1200W x 465D x 566H) + 750mm round frameless mirror
    {
      const wallX = 4.943, d = 0.465, w = 1.20, bz = -5.85;
      const x0 = wallX, x1 = wallX + d, xm = (x0 + x1) / 2;
      const cabB = 0.34, cabT = 0.84, topT = 0.04, topY = cabT + topT;
      // Wall-hung cabinet body + 2 wide drawers with finger-pull reveal
      addBox(d - 0.02, cabT - cabB, w - 0.01, xm - 0.01, (cabB + cabT) / 2, bz, matDiningTimber);
      for (const [y0, y1] of [[cabB, 0.59], [0.59, cabT]]) {
        addBox(0.018, y1 - y0 - 0.006, w - 0.012, x1 - 0.009, (y0 + y1) / 2, bz, matDiningTimber);
        addBox(0.006, 0.010, w - 0.10, x1 - 0.004, y1 - 0.02, bz, matFrame);
      }
      // Moulded white top + integrated basin + matte-black wall mixer/spout
      const matTopWhite = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.45, envMapIntensity: 0.3 }));
      addBox(d + 0.008, topT, w, xm + 0.004, cabT + topT / 2, bz, matTopWhite);
      const bx = wallX + 0.25;
      addBox(0.36, 0.08, 0.54, bx, topY + 0.02, bz, matCeramic);
      const matBowl = warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xe4e2dc, roughness: 0.3, envMapIntensity: 0.35 }));
      addBox(0.28, 0.004, 0.46, bx, topY + 0.062, bz, matBowl);
      addBox(0.04, 0.004, 0.04, bx - 0.02, topY + 0.065, bz, matNickel);           // waste
      addElysianMinimalWallSet(wallX, 1, bz, 1.07);                               // ABI Elysian Minimal Mixer & Spout Set (Brushed Nickel)
      // Round 750mm frameless mirror, centred over the 1200mm vanity
      const mirrorY = 1.62, mirrorR = 0.375;
      const mirror = new THREE.Mesh(
        new THREE.CylinderGeometry(mirrorR, mirrorR, 0.012, 80),
        warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xdfe6ea, roughness: 0.04, metalness: 0.92 }))
      );
      mirror.rotation.z = Math.PI / 2;
      mirror.position.set(wallX + 0.012, mirrorY, bz);
      mirror.name = 'Main_Bath_Round_750_Mirror';
      group.add(mirror);

      // About Space Forte with Yosh opal glass (black, LED, 120mm globe), one either side of the
      // mirror, midway between its edge and the end of the vanity.
      const black = new THREE.MeshStandardMaterial({ color: 0x202020, roughness: 0.44, metalness: 0.45 });
      const opal = new THREE.MeshStandardMaterial({
        color: 0xf7f3ea, emissive: 0xffdfb8, emissiveIntensity: 0.6, roughness: 0.35,
      });
      const glows = [-1, 1].map((side) => {
        const forte = new THREE.Group();
        forte.name = 'Main_Bath_Forte_Yosh_Opal_120';
        forte.position.set(wallX, mirrorY, bz + side * (mirrorR + w / 2) / 2);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 48), black);
        base.rotation.z = Math.PI / 2;
        base.position.x = 0.007;
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 48, 32), opal);
        globe.position.x = 0.064;
        const glow = new THREE.PointLight(0xffdcb0, 0.05, 0.9, 2);
        glow.position.x = 0.15;
        forte.add(base, globe, glow);
        group.add(forte);
        return glow;
      });
      const mbLight = new THREE.PointLight(0xffc88a, 1.4, 5.0, 1.8);
      mbLight.position.set(6.22, 2.25, -6.50);
      group.add(mbLight);
      lighting?.onMoodChange?.((mood) => {
        const mult = mood === 'dusk' ? 1.8 : mood === 'golden' ? 1.0 : 0.2;
        opal.emissiveIntensity = 0.6 * mult;
        for (const glow of glows) glow.intensity = 0.05 * mult;
        mbLight.intensity = 1.4 * mult;
      });
    }

    // --- 4) POWDER ROOM / WC (x = 7.56..8.73, z = -7.95..-5.00) ---
    ceramicWC(group, matCeramic, matNickel, 'Powder WC', 8.145, -7.59, 0);
    powderVanity(group, diningOak, matCeramic, matNickel, matMarble);
    addElysianMinimalWallSet(9.342, -1, -5.4175, 1.045);

    // --- 5) ENSUITE (x = 0.22..1.78, z = -7.95..-4.00) ---
    ensuiteTextiles(group);
    const clearScreen = matShowerGlass.clone();
    clearScreen.color.setHex(0xc7d5ca);
    clearScreen.opacity = 0.14;
    clearScreen.metalness = 0;
    // Walk-in shower across north end (wall-to-wall 1590mm, z = -7.90..-6.90) + hinged glass door + 2x Habo narrow-beam downlights
    // Shower floor: same limestone tile, laid in WET-AREA TILES (falls to the strip drain)
    addBox(1.32, 0.008, 0.06, 0.98, 0.086, -7.82, matStainless);            // Linear stainless strip drain
    // Wall-to-wall FRAMELESS shower screen & hinged glass door along z = -6.90 (x = 0.224..1.721, 1590mm)
    // East frameless fixed glass panel (x = 0.92..1.72, 800mm) + minimal Brushed Nickel wall/floor clamps
    addBox(0.80, 2.00, 0.010, 1.32, 1.07, -6.90, clearScreen, false, false);
    for (const cy of [0.35, 1.75]) addBox(0.036, 0.055, 0.026, 1.702, cy, -6.90, matNickel);
    addBox(0.055, 0.024, 0.026, 1.02, 0.084, -6.90, matNickel);
    // West frameless hinged glass door (x = 0.224..0.914, ~690mm) with Brushed Nickel wall hinges & pull handle
    addBox(0.69, 1.98, 0.010, 0.569, 1.07, -6.90, clearScreen, false, false);
    for (const hy of [0.35, 1.75]) {
      addBox(0.042, 0.075, 0.028, 0.242, hy, -6.90, matNickel);             // Brushed Nickel wall-mount hinges
    }
    const ensHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.24, 14), matNickel);
    ensHandle.position.set(0.855, 1.06, -6.85);
    for (const y of [0.955,1.165]) addBox(0.014,0.014,0.05,0.855,y,-6.875,matNickel);
    group.add(ensHandle);

    // 2x About Space Habo narrow-beam recessed ceiling downlights: 20cm from back wall (z = -7.72), 80cm apart (x = 0.57 & 1.37)
    addHaboDownlights([[0.57, -7.72], [1.37, -7.72]]);
    // Brushed Nickel 400mm shower arm + rain head, rounded-rectangle hand shower & wall-mounted shelf
    addShowerCombo(1.72, -1, -7.40);
    ceramicWC(group, matCeramic, matNickel, 'Ensuite WC', 1.38, -6.28, -Math.PI/2);                                 // Ensuite W/C against east wall facing west
    // Ensuite: ADP Drift 1200 wall-hung vanity, single LEFT offset basin and mixer (owner; PD26221-05 draws
    // 1500), matte white solid-surface top, 2 wide drawers with bevel finger-pull; ADP Eclipse 900
    // round mirror; ABI Elysian basin mixer in Brushed Nickel (180 high, ~106 reach).
    // Facing the vanity (looking east), "left" is toward the shower (-Z).
    {
      const wallX = 1.717, zc = -4.99, bowlOffset = 0.30, bowlZ = zc - bowlOffset;
      const matSolidSurface = warmSkyFill(new THREE.MeshStandardMaterial({
        color: 0xf3f2ef, roughness: 0.5, envMapIntensity: 0.3, side: THREE.DoubleSide,
      }));
      driftVanity(group, matDiningTimber, matSolidSurface, matNickel, wallX, zc, 1.2, bowlOffset);
      // ABI Elysian basin mixer, Brushed Nickel (shifted slightly left of bowl center)
      const tx = wallX - 0.07, ty = 0.85, mixerZ = bowlZ - 0.08;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.18, 24), matNickel);
      body.position.set(tx, ty + 0.09, mixerZ);
      group.add(body);
      addBox(0.106, 0.016, 0.022, tx - 0.053, ty + 0.172, mixerZ, matNickel);        // spout (106 reach)
      addBox(0.012, 0.012, 0.07, tx + 0.005, ty + 0.15, mixerZ + 0.04, matNickel);  // side lever
      // ADP Eclipse 900 round mirror with rear LED backlight (turns ON in dark/dusk mode)
      const mr = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.012, 64),
        warmSkyFill(new THREE.MeshStandardMaterial({ color: 0xdfe6ea, roughness: 0.04, metalness: 0.92 })));
      mr.rotation.z = Math.PI / 2;
      mr.position.set(wallX - 0.012, 1.62, zc);
      mr.name = 'Ensuite_Eclipse_900_Mirror';
      group.add(mr);

      const matMirrorLED = new THREE.MeshStandardMaterial({
        color: 0xffd7a6, emissive: 0xffb86c, emissiveIntensity: 0, roughness: 0.3,
      });
      const ledHalo = new THREE.Mesh(new THREE.RingGeometry(0.41, 0.465, 64), matMirrorLED);
      ledHalo.rotation.y = -Math.PI / 2;
      ledHalo.position.set(wallX - 0.002, 1.62, zc);
      ledHalo.visible = false;
      group.add(ledHalo);
      const ensLight = new THREE.PointLight(0xffe0b9, 1.45, 4.1, 1.8);
      ensLight.position.set(0.97, 2.05, -6.20);
      group.add(ensLight);
      lighting?.onMoodChange?.((mood) => {
        const isDark = mood === 'dusk';
        ledHalo.visible = isDark;
        matMirrorLED.emissiveIntensity = isDark ? 2.4 : 0;
        ensLight.intensity = isDark ? 1.9 : mood === 'golden' ? 1.45 : 0.55;
      });

      // Opposite side wall (SW/west wall, inner tile face x = 0.228): 800mm towel rail + robe hook in Brushed Nickel
      const oppX = 0.228;
      // Clear of Door 8 fully open (tip about z -4.95) and of the shower door swing (z -6.21) (owner)
      const railZ = -5.55, railY = 1.08, railLen = 0.80, railProj = 0.075;
      const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, railLen, 16), matNickel);
      railBar.rotation.x = Math.PI / 2;
      railBar.position.set(oppX + railProj, railY, railZ);
      group.add(railBar);
      for (const dz of [-0.36, 0.36]) {
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.010, 16), matNickel);
        flange.rotation.z = Math.PI / 2;
        flange.position.set(oppX + 0.005, railY, railZ + dz);
        group.add(flange);
        addBox(railProj, 0.016, 0.016, oppX + railProj / 2, railY, railZ + dz, matNickel);
      }

      const hookZ = -6.72, hookY = 1.40; // near shower side, 1400mm high
      const hookRose = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.010, 16), matNickel);
      hookRose.rotation.z = Math.PI / 2;
      hookRose.position.set(oppX + 0.005, hookY, hookZ);
      group.add(hookRose);
      const hookStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.048, 12), matNickel);
      hookStem.rotation.z = Math.PI / 2;
      hookStem.position.set(oppX + 0.029, hookY, hookZ);
      group.add(hookStem);
      const hookTip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.028, 12), matNickel);
      hookTip.position.set(oppX + 0.050, hookY + 0.010, hookZ);
      group.add(hookTip);
    }
    // Japandi oatmeal-linen L-shaped modular sofa facing the TV under W9 (-Z).
    // Keep the window end fixed. The 2.55 m run leaves 1.07 m lateral
    // clearance to the peninsula and a diagonal gap of 1.10 m at the turn.
    {
      // Whole sofa set 500 mm back from the TV (owner); 0.67 m stays clear to the dining table.
      const sofa = new THREE.Group();
      sofa.name = 'Living_Sofa';
      sofa.position.z = 0.50;
      group.add(sofa);
      const {oatmeal:matSofa, seat:matSofaCushion} = sofaFinishes(sofa, warmSkyFill);
      const soft = (w, h, d, x, y, z, mat, r = 0.04) => {
        const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        sofa.add(m);
        return m;
      };
      const floorY = 0.06, baseH = 0.30;
      const mainX0 = 16.90, mainX1 = 19.45, mainZ0 = -4.875, mainZ1 = -3.975;
      const retX0 = 18.55, retZ0 = -5.50;
      // A recessed timber foot leaves a narrow shadow below the upholstery.
      soft(2.41,0.055,0.76,18.175,0.0875,-4.425,matFrame,0.012);
      soft(0.76,0.055,0.625,19,0.0875,-5.11,matFrame,0.012);
      soft(mainX1 - mainX0, baseH - 0.05, mainZ1 - mainZ0, (mainX0 + mainX1) / 2, floorY + baseH / 2 + 0.025, (mainZ0 + mainZ1) / 2, matSofa, 0.03);
      soft(mainX1 - retX0, baseH - 0.05, mainZ0 - retZ0, (retX0 + mainX1) / 2, floorY + baseH / 2 + 0.025, (retZ0 + mainZ0) / 2, matSofa, 0.03);
      // Back cushions: along the main run (south) and the return (NE side)
      const backT = 0.22, backH = 0.50, backY = floorY + baseH + backH / 2 - 0.02;
      soft(mainX1 - mainX0, backH, backT, (mainX0 + mainX1) / 2, backY, mainZ1 - backT / 2, matSofa, 0.06);
      soft(backT, backH, mainZ1 - backT - retZ0, mainX1 - backT / 2, backY, (retZ0 + mainZ1 - backT) / 2, matSofa, 0.06);
      // Low arm at the open west end
      soft(0.20, 0.30, mainZ1 - mainZ0, mainX0 + 0.10, floorY + baseH + 0.13, (mainZ0 + mainZ1) / 2, matSofa, 0.06);
      // Two full seats beside the window-side chaise.
      const seatH = 0.14, seatY = floorY + baseH + seatH / 2 - 0.01;
      const seatZ0 = mainZ0 + 0.02, seatZ1 = mainZ1 - backT;
      const runX0 = mainX0 + 0.20, runW = (retX0 - runX0) / 2;
      for (let i = 0; i < 2; i++) {
        const x = runX0 + (i + 0.5) * runW;
        soft(runW - 0.02, seatH, seatZ1 - seatZ0, x, seatY, (seatZ0 + seatZ1) / 2, matSofaCushion, 0.05);
      }
      const cX0 = retX0 + 0.01, cX1 = mainX1 - backT - 0.01;
      soft(cX1 - cX0, seatH, seatZ1 - seatZ0, (cX0 + cX1) / 2, seatY, (seatZ0 + seatZ1) / 2, matSofaCushion, 0.05); // corner
      soft(cX1 - cX0, seatH, mainZ0 - 0.01 - (retZ0 + 0.02), (cX0 + cX1) / 2, seatY, (retZ0 + 0.02 + mainZ0 - 0.01) / 2, matSofaCushion, 0.05); // chaise
    }

    // Japandi low platform beds. Orientation: +X ≈ NE, +Z ≈ SE, so East lies on the
    // +X/+Z diagonal. Each bed has its head on the room's WEST (SW-side) wall and runs +X;
    // the SE window (W6/W5/W4) is then front-right of the pillows, so the natural sight
    // line from bed to window runs East (toward the E–NE view). Beds sit ~1.3–1.6m back
    // from the window so that diagonal stays clear, bedsides line up with the plan GPOs
    // (Master, Bed 2), and every bed stays clear of door swings and the WIR opening.
    {
      const weave = fabric();
      const matLinen = warmSkyFill(weave(0xf1ede5));
      const matSheet = warmSkyFill(weave(0xf1ede5));
      const matDuvet = warmSkyFill(weave(0xcfc4b2));
      const matThrow = warmSkyFill(weave(0x8c8f7e)); // sage-olive throw
      const matLampShade = new THREE.MeshStandardMaterial({
        color: 0xf3eadb, emissive: 0xffd9a8, emissiveIntensity: 0.35, roughness: 0.9,
      });
      const floorY = 0.06;
      const soft = (w, h, d, x, y, z, mat, r = 0.03) => {
        const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2 - 0.001)), mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        group.add(m);
        return m;
      };
      const addBedside = (x, z, dir = 1, width = 0.40, shadeMat = matLampShade, large = false) => {
        soft(0.45, 0.42, width, x, floorY + 0.21, z, matDiningTimber, 0.012);
        soft(0.005, 0.01, width - 0.04, x + dir * 0.226, floorY + 0.30, z, matFrame, 0.002); // drawer reveal
        if (large) { // 560 mm tall: rounded ceramic base and a 310 mm linen shade
          const top = floorY + 0.42;
          const profile = [[0, 0], [0.058, 0], [0.066, 0.006], [0.084, 0.05], [0.092, 0.10], [0.088, 0.15],
            [0.070, 0.20], [0.042, 0.24], [0.022, 0.265], [0.016, 0.30], [0.014, 0.36], [0, 0.36]];
          const body = new THREE.Mesh(new THREE.LatheGeometry(profile.map((q) => new THREE.Vector2(...q)), 40), matCeramic);
          body.position.set(x, top, z);
          const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.155, 0.24, 40, 1, true), shadeMat);
          drum.position.set(x, top + 0.44, z);
          body.name = 'Bedside_Lamp_Base';
          drum.name = 'Bedside_Lamp_Shade';
          body.castShadow = body.receiveShadow = true;
          group.add(body, drum);
          return;
        }
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.22, 16), matCeramic);
        base.position.set(x, floorY + 0.42 + 0.11, z);
        group.add(base);
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 0.17, 20, 1, true), shadeMat);
        shade.position.set(x, floorY + 0.42 + 0.30, z);
        group.add(shade);
      };
      // xWall = inner face of the headboard wall; zc = bed centreline; w = mattress width;
      // dir = +1 when the head is on a west wall (bed runs +X), -1 on an east wall (runs -X).
      const addBed = (name, xWall, zc, w, len = 2.03, sides = [true, true], dir = 1) => {
        const at = (d) => xWall + dir * d;
        const headT = 0.06, foot = headT + len + 0.04;
        const x1 = at(foot), xm = at(headT + (len + 0.04) / 2);
        // Headboard: low pale-oak panel, full bed width
        soft(headT, 0.95, w + 0.10, at(headT / 2), floorY + 0.475, zc, matDiningTimber, 0.015).name = name + '_Headboard';
        // Low platform frame (recessed plinth reads as floating)
        soft(len + 0.04, 0.16, w + 0.10, xm, floorY + 0.12 + 0.08, zc, matDiningTimber, 0.015);
        soft(len - 0.10, 0.12, w - 0.10, xm, floorY + 0.06, zc, matFrame, 0.01);
        // Mattress + fitted sheet
        soft(len, 0.22, w, xm, floorY + 0.28 + 0.11, zc, matLinen, 0.05);
        addBedding(group, {
          x: at(headT + 0.02), y: floorY + 0.50, z: zc, width: w, length: len, dir,
          linen: matLinen, sheet: matSheet, duvet: matDuvet, throwRug: matThrow,
        });
        // Bedside tables
        if (sides[0]) addBedside(at(0.25), zc - w / 2 - 0.30, dir);
        if (sides[1]) addBedside(at(0.25), zc + w / 2 + 0.30, dir);
      };

      // Master (x 0.22–3.59): King 1.83 x 2.03 on the SW wall, centred between the plan's
      // bedside GPOs (z = -3.40 / -1.10). Foot ends at x≈2.35, leaving the WIR opening
      // (x 2.44–3.59 on the north wall) and a 1.2m path to the east wall clear.
      // Bed sits 0.4m toward the window (centre z -1.85) to keep the approach to Door 8 clear.
      addBed('Master_Bed', 0.22, -1.85, 1.83, 2.03, [false, false]);
      // Floor-to-ceiling linen curtains on a ceiling track, wall to wall across W6 (owner). Drawn open.
      addCeilingCurtain(group, {
        name: 'Master_Curtain', x0: 0.235, x1: 3.53, z: -0.32, ceiling: ceilH, floor: 0.072,
        panels: [[0.62, 1.13], [2.98, 3.49]], warm: warmSkyFill, trackMaterial: matDoorJamb,
      });
      // 55" Wall-mounted Master TV + slim bracket on the opposite dividing wall (x = 3.54, centred at z = -1.85 facing bed)
      {
        const matMasterTV = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.16, metalness: 0.45 });
        addBox(0.024, 0.30, 0.44, 3.537 - 0.012, 1.42, -1.85, matFrame);        // low-profile wall mount bracket
        addBox(0.036, 0.70, 1.23, 3.537 - 0.042, 1.42, -1.85, matMasterTV);     // 55" slim wall-mounted TV
      }
      // Slim 300 mm bedside tables with lamps; both stay clear of the Door 8 opening (x 0.70-1.57).
      {
        const shade = matLampShade.clone();
        shade.side = THREE.DoubleSide;
        lighting?.onMoodChange?.((mood) => {
          shade.emissiveIntensity = mood === 'dusk' ? 0.95 : mood === 'golden' ? 0.6 : 0.2;
        });
        for (const z of [-1.85 - 1.135, -1.85 + 1.135]) {
          addBedside(0.47, z, 1, 0.30, shade, true);
          lighting?.addWarmLight([0.47, floorY + 0.86, z], 0.85, 3.0, 0xffcf98);
        }
      }
      // Bed 2 keeps the king single and study desk.
      addBed('Bed_2_Bed', 6.625, -1.255, 1.07, 2.03, [false, true], -1); // side table touches SE wall
      // Centre on the finished wall. Slim 300 mm tables clear the swing of Door 10.
      const bed3Centre = (-3.945 - 0.22) / 2;
      addBed('Bed_3_Bed', 6.735, bed3Centre, 1.38, 1.88, [false, false]);
      for (const side of [-1, 1]) addBedside(6.985, bed3Centre + side * 0.92, 1, 0.30);

      // Bed 2: 1x About Space Mesa 200 LED Wall Light (200mmL x 90mmH x 80mmD, white aluminium)
      //        on the OTHER (west) side of W5 window (x = 4.015, z = -0.22) at 1900mm AFFL (y = 1.96m)
      // Bed 3: 1x About Space Palka 240 V2 LED Wall Light (240mmW x 15mmH x 80mmD) on SE window wall near bedhead (2100mm AFFL)
      {
        const matPalkaWhite = new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 0.40, metalness: 0.12 });
        const matBedWallLED = new THREE.MeshStandardMaterial({
          color: 0xfff4e0, emissive: 0xffd394, emissiveIntensity: 1.85, roughness: 0.25,
        });
        const matBedWallWash = new THREE.MeshBasicMaterial({
          color: 0xffd79a, transparent: true, opacity: 0.24, depthWrite: false,
        });

        // Bed 2: About Space Mesa 200 Wall Light at x=4.015 (west pier beside W5), SE wall z=-0.22, 1900mm AFFL (y=1.96m)
        {
          const xPos = 4.015, zWall = -0.22, y = floorY + 1.90;
          const g = new THREE.Group();
          g.name = 'Mesa_200_Wall_Light_Bed_2';
          g.position.set(xPos, y, zWall);

          // Matte white architectural aluminium housing (200mm L x 90mm H x 80mm D projecting -Z into room)
          const body = new THREE.Mesh(new RoundedBoxGeometry(0.20, 0.090, 0.080, 2, 0.008), matPalkaWhite);
          body.position.set(0, 0, -0.040);
          body.castShadow = true;
          body.receiveShadow = true;
          g.add(body);

          // Top & bottom recessed 3000K LED diffuser strips
          for (const dy of [0.044, -0.044]) {
            const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.172, 0.004, 0.052), matBedWallLED);
            diffuser.position.set(0, dy, -0.040);
            g.add(diffuser);
          }

          // Soft warm up/down wall wash on the SE pier
          for (const dir of [1, -1]) {
            const wash = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), matBedWallWash);
            wash.rotation.y = Math.PI; // face -Z into bedroom
            wash.position.set(0, dir * 0.22, -0.003);
            g.add(wash);
          }

          group.add(g);
        }

        // Bed 3: Palka 240 V2 LED Wall Light at x=7.105, SE window wall z=-0.22 (facing -Z), 2100mm AFFL (y=2.16m)
        {
          const xPos = 7.105, zWall = -0.22, y = floorY + 2.10;
          const g = new THREE.Group();
          g.name = 'Palka_240_Wall_Light_Bed_3';
          g.position.set(xPos, y, zWall);

          const body = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.015, 0.080, 2, 0.003), matPalkaWhite);
          body.position.set(0, 0, -0.040);
          body.castShadow = true;
          body.receiveShadow = true;
          g.add(body);

          const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.216, 0.004, 0.056), matBedWallLED);
          diffuser.position.set(0, 0.008, -0.040);
          g.add(diffuser);

          const wash = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.34), matBedWallWash);
          wash.rotation.y = Math.PI;
          wash.position.set(0, 0.18, -0.003);
          g.add(wash);

          group.add(g);
        }
      }
      const matRobe = matJapandiCab;
      const addRobe = (name, x0, x1) => {
        const z0 = -3.945, depth = 0.55, h = 2.10, zf = z0 + depth;
        const xm = (x0 + x1) / 2, w = x1 - x0;
        const body = soft(w, h, depth, xm, floorY + h / 2, z0 + depth / 2, matRobe, 0.006);
        body.name = name;
        // Two sliding door panels (overlapping reveal) + slim matte-black vertical pulls
        const half = w / 2;
        addBox(0.004, h - 0.06, 0.012, xm, floorY + h / 2, zf + 0.006, matFrame);           // centre reveal
        addBox(w - 0.02, 0.006, 0.012, xm, floorY + h - 0.03, zf + 0.006, matFrame);       // top track
        for (const px of [x0 + 0.06, x1 - 0.06]) {
          addBox(0.018, 0.32, 0.02, px, floorY + 1.05, zf + 0.012, matFrame);
        }
        return half;
      };
      addRobe('Bed_2_Robe', 3.645, 4.845); // 1.2m wide in the west corner
      addRobe('Bed_3_Robe', 8.515, 9.715); // 1.2m wide in the east corner

      // Desk against a side wall at xWall; side = -1 for an east wall (desk extends -X),
      // +1 for a west wall. z0 = door end (legs), z1 = bed end (drawer pedestal).
      // Chair is shown tucked in, so the desk only takes ~0.5m off the walkway.
      const addDesk = (name, xWall, side, z0, z1) => {
        const depth = 0.50, topY = floorY + 0.72, zm = (z0 + z1) / 2, len = z1 - z0;
        const at = (d) => xWall + side * d; // x at distance d out from the wall
        const xf = at(depth);               // desk front edge
        soft(depth, 0.03, len, at(depth / 2), topY - 0.015, zm, matDiningTimber, 0.008).name = name;
        // Slim drawer pedestal (bed end) + one leg pair (door end)
        soft(0.46, 0.62, 0.36, at(0.245), floorY + 0.31, z1 - 0.20, matDiningTimber, 0.008);
        addBox(0.006, 0.006, 0.32, at(depth - 0.018), floorY + 0.45, z1 - 0.20, matFrame); // drawer reveal
        for (const d of [0.05, depth - 0.05]) {
          soft(0.04, 0.69, 0.04, at(d), floorY + 0.345, z0 + 0.05, matDiningTimber, 0.006);
        }
        // Floating shelf above
        soft(0.25, 0.025, len, at(0.125), floorY + 1.22, zm, matDiningTimber, 0.006);
        // Task lamp: base, arm, head (door end)
        addBox(0.12, 0.02, 0.12, at(0.12), topY + 0.01, z0 + 0.18, matFrame);
        addBox(0.015, 0.40, 0.015, at(0.12), topY + 0.21, z0 + 0.18, matFrame);
        addBox(0.18, 0.02, 0.06, at(0.20), topY + 0.41, z0 + 0.18, matFrame);
        // Chair tucked into the knee space between the legs and the pedestal
        const cx = xf + side * 0.10, cz = (z0 + 0.07 + z1 - 0.38) / 2;
        soft(0.42, 0.03, 0.42, cx, floorY + 0.45, cz, matDiningTimber, 0.008);
        soft(0.03, 0.30, 0.40, cx + side * 0.20, floorY + 0.68, cz, matDiningTimber, 0.008);
        for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) {
          soft(0.03, 0.44, 0.03, cx + dx, floorY + 0.22, cz + dz, matDiningTimber, 0.006);
        }
      };
      // Bed 2: east wall, just inside Door 9 (hinge x 6.475; leaf reaches z -3.13).
      addDesk('Bed_2_Desk', 6.625, -1, -3.08, -2.08);

      // Office / Bed 4 built-in BENCH (desk) per PD26221-05: along the east wall
      // (inner face x ≈ 13.07), 600 deep, from the hall wall (z -5.055) to just short of
      // W8 (z -6.91). User faces East with W8 front-left. Plan GPO (13.09, -6.34) and the
      // item-8 Cat-6 point sit under the bench.
      {
        furnishOffice(group, matDiningTimber, matFrame, lighting);

        // Reusable Architectural Floor Lamp (matte-black base & stem, brushed-brass collar, warm linen drum shade)
        {
          const matLampBlack = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.42, metalness: 0.45 });
          const matLampBrass = new THREE.MeshStandardMaterial({ color: 0xc8a45a, roughness: 0.30, metalness: 0.80 });
          const matLampShade = new THREE.MeshStandardMaterial({
            color: 0xf4ead8,
            emissive: 0xffb35c,
            emissiveIntensity: 0.65,
            roughness: 0.88,
            side: THREE.DoubleSide,
          });
          const matLampBulb = new THREE.MeshStandardMaterial({
            color: 0xfff6e5,
            emissive: 0xffc675,
            emissiveIntensity: 1.8,
            roughness: 0.2,
          });
          lighting?.onMoodChange?.((mood) => {
            matLampShade.emissiveIntensity = mood === 'dusk' ? 1.05 : mood === 'golden' ? 0.65 : 0.12;
            matLampBulb.emissiveIntensity = mood === 'dusk' ? 2.4 : mood === 'golden' ? 1.8 : 0.3;
          });

          const addFloorLamp = (name, lx, lz) => {
            const lampGroup = new THREE.Group();
            lampGroup.name = name;
            lampGroup.position.set(lx, floorY, lz);

            const base = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.022, 28), matLampBlack);
            base.position.y = 0.011;
            base.castShadow = true;
            base.receiveShadow = true;
            lampGroup.add(base);

            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 1.46, 16), matLampBlack);
            stem.position.y = 0.022 + 0.73;
            stem.castShadow = true;
            lampGroup.add(stem);

            const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.045, 16), matLampBrass);
            collar.position.y = 1.49;
            lampGroup.add(collar);

            const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.195, 0.28, 28, 1, true), matLampShade);
            shade.position.y = 1.56;
            shade.castShadow = true;
            lampGroup.add(shade);

            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), matLampBulb);
            bulb.position.y = 1.54;
            lampGroup.add(bulb);

            group.add(lampGroup);
            lighting?.addWarmLight([lx, floorY + 1.54, lz], 0.85, 2.8, 0xffd3a0);
          };

          // Bedroom 4 / Office floor lamp in NE corner beside desk (replaces ceiling spotlight)
          addFloorLamp('Office_Floor_Lamp', 12.68, -7.70);
        }
      }
    }

    // ---------------------------------------------------------------
    // PD26221-16 Rev04 ELECTRICAL / RCP: LED sealed downlights + HRV ceiling outlets (C.O.)
    // Positions traced from the RCP (1:100) and mapped onto the model's room grid:
    //   x = 3.59 + (px - 352) * 0.01175 (Master|Bed 2 wall = px 352)
    //   z piecewise: NW rooms px 63..306 -> z -7.93..-5.00; hall 306..405 -> -5.00..-4.00;
    //                SE rooms 405..718 -> -4.00..-0.22
    // Shielded apertures and local diffuse light keep the adjoining rooms unaffected.
    // ---------------------------------------------------------------
    {
      const rcpX = (px) => 3.59 + (px - 352) * 0.01175;
      const rcpZ = (py) => py <= 306 ? -7.93 + (py - 63) * (2.93 / 243)
        : py <= 405 ? -5.00 + (py - 306) * (1.00 / 99)
        : -4.00 + (py - 405) * (3.78 / 313);
      const rakedTilt = (10.0 * Math.PI) / 180;
      const rakedUnderY = (z) =>
        (mainRoofY(-6.4) + mainRoofY(-0.2)) / 2 - 0.48 - 0.041 - (z + 3.30) * Math.tan(rakedTilt);
      const ceilingAt = (x, z) => x < 13.2 ? { y: ceilH, tilt: 0 } : { y: rakedUnderY(z), tilt: rakedTilt };
      const matDL = new THREE.MeshStandardMaterial({ color: 0xffefdc, emissive: 0xffd29c, emissiveIntensity: 1.1925 });
      const matDLTrim = new THREE.MeshStandardMaterial({ color: 0xf4f1eb, roughness: 0.78 });
      const baffle = new THREE.MeshStandardMaterial({ color: 0x776e63, roughness: 0.85, side: THREE.BackSide });
      const hallLevel = { value: 0.45 };
      lighting?.onMoodChange(mood => {
        hallLevel.value = mood === 'dusk' ? 0.85 : mood === 'golden' ? 0.45 : 0.14;
        matDL.emissiveIntensity = 0.45 + hallLevel.value * 1.65;
      });
      const matVent = new THREE.MeshStandardMaterial({ color: 0xb9bdc1, roughness: 0.6 });
      const matVentGrille = new THREE.MeshStandardMaterial({ color: 0x5e6266, roughness: 0.7 });
      const fixtures = new THREE.Group();
      fixtures.name = 'PD26221_16_Ceiling_Lights_And_HRV_Outlets';
      const mountCeiling = (name, px, py) => {
        const x = rcpX(px), z = rcpZ(py), c = ceilingAt(x, z);
        const g = new THREE.Group();
        g.name = name;
        g.position.set(x, c.y, z);
        g.rotation.x = c.tilt;
        fixtures.add(g);
        return g;
      };
      // The small lens sits above a tapered inner lip so it disappears at grazing angles.
      const trimGeo = new THREE.LatheGeometry([
        new THREE.Vector2(0.035, 0), new THREE.Vector2(0.046, 0),
        new THREE.Vector2(0.047, 0.002), new THREE.Vector2(0.047, 0.016),
      ], 32);
      const baffleGeo = new THREE.CylinderGeometry(0.018, 0.035, 0.012, 32, 1, true);
      const lensGeo = new THREE.CircleGeometry(0.018, 32).rotateX(Math.PI / 2);
      const downlights = {
        Ensuite: [[118, 245]],
        WIR: [[297, 152], [297, 298]],
        Stair_A: [[408, 186]],
        Main_Bath: [[576, 182]], // owner: single light, centred in the room
        Office: [[922, 178], [1052, 178]],
        Hall: [[487.6, 357], [758.8, 357], [1030, 357]], // owner: 3 evenly spaced, x = 5.18 / 8.37 / 11.56
        Master: [[297.5, 487.8], [297.5, 678.3]], // owner: past the foot of the bed (x 2.95), either side of the TV (z -3.00 / -0.70)
        Bed_2: [[485, 530], [485, 635]],
        Bed_3: [[748, 528], [748, 635]],
        Laundry: [[951, 500], [951, 633]],
        Pantry: [[1095, 562]],
        Kitchen: [[1270, 350], [1270, 497], [1270, 652]],
        Living_Dining: [[1462, 432], [1613, 432]],
      };
      for (const [room, pts] of Object.entries(downlights)) {
        for (const [px, py] of pts) {
          const g = mountCeiling('Downlight_' + room, px, py);
          for (const [geometry, material, y] of [
            [trimGeo, matDLTrim, -0.015], [baffleGeo, baffle, -0.009], [lensGeo, matDL, -0.003],
          ]) {
            const part = new THREE.Mesh(geometry, material);
            part.position.y = y;
            g.add(part);
          }
        }
      }

      // Evaluate the three broad pools on actual plaster and door surfaces. No
      // transparent planes across openings and no point lights leaking into bedrooms.
      const hallX = downlights.Hall.map(([px]) => rcpX(px));
      for (const material of [matInteriorWall, matDoorJamb, matIntDoor]) {
        const skyFill = material.onBeforeCompile; // keep the warm sky fill underneath
        const skyKey = material.customProgramCacheKey();
        material.customProgramCacheKey = () => 'hallDiffuse|' + skyKey;
        material.onBeforeCompile = shader => {
          skyFill(shader);
          shader.uniforms.hallLevel = hallLevel;
          shader.uniforms.hallX = { value: new THREE.Vector3(...hallX) };
          shader.vertexShader = 'varying vec3 housePos;\n' + shader.vertexShader.replace(
            '#include <project_vertex>', `#include <project_vertex>
            housePos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
          shader.fragmentShader = `varying vec3 housePos;
            uniform vec3 hallX;
            uniform float hallLevel;
          ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            float hallDepth = abs(housePos.z + 4.5);
            if (hallDepth < 0.55 && housePos.x > 3.59 && housePos.x < 13.15) {
              float dropY = 2.55 - housePos.y;
              float spread = 0.5 + 0.55 * max(dropY, 0.0);
              vec3 offsetX = (vec3(housePos.x) - hallX) / spread;
              float pools = dot(exp(-offsetX * offsetX), vec3(1.0));
              float fade = smoothstep(0.02, 0.62, dropY) * exp(-0.68 * dropY);
              fade *= 1.0 - smoothstep(0.46, 0.55, hallDepth);
              totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.68, 0.40) * hallLevel * pools * fade;
            }`);
        };
      }

      // About Space Camilla Ceiling Light (Ø250mm ribbed champagne glass shade + matte black canopy)
      // Mounted at exact centre of Toilet / PWDR ceiling (x = 8.145, z = -6.475, y = ceilH = 2.55m)
      {
        const cx = 8.145, cz = -6.475;
        const camilla = new THREE.Group();
        camilla.name = 'Camilla_Ceiling_Light_PWDR';
        camilla.position.set(cx, ceilH, cz);

        const matCamillaBase = new THREE.MeshStandardMaterial({ color: 0x1d1f23, roughness: 0.42, metalness: 0.35 });
        // Translucent champagne ribbed glass (no `transmission` -> avoids full extra opaque render pass!)
        const matCamillaGlass = new THREE.MeshStandardMaterial({
          color: 0xf7e7cf,
          roughness: 0.14,
          metalness: 0.08,
          transparent: true,
          opacity: 0.50,
          depthWrite: false,
          envMapIntensity: 1.4,
        });
        const matCamillaBulb = new THREE.MeshStandardMaterial({
          color: 0xfff3dc, emissive: 0xffc878, emissiveIntensity: 2.2, roughness: 0.25,
        });

        // Ø100mm x 25mm matte-black ceiling plate + collar
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.025, 24), matCamillaBase);
        plate.position.y = -0.0125;
        camilla.add(plate);
        const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.045, 16), matCamillaBase);
        holder.position.y = -0.048;
        camilla.add(holder);

        // Warm glowing E27 bulb inside shade
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 14), matCamillaBulb);
        bulb.position.y = -0.115;
        camilla.add(bulb);

        // Ø250mm x 230mm ribbed/fluted glass shade (subtle scalloped profile + vertical ribs)
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.22, 32, 1, true), matCamillaGlass);
        shade.position.y = -0.145;
        camilla.add(shade);
        for (let r = 0; r < 16; r++) {
          const ang = (r / 16) * Math.PI * 2;
          const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.22, 6), matCamillaGlass);
          rib.position.set(Math.cos(ang) * 0.110, -0.145, Math.sin(ang) * 0.110);
          rib.rotation.z = -Math.cos(ang) * 0.13;
          rib.rotation.x = Math.sin(ang) * 0.13;
          camilla.add(rib);
        }

        group.add(camilla);
        lighting?.addWarmLight([cx,ceilH-0.29,cz], 1.35, 2.55, 0xffce95);
      }

      // 1) Dining Light: Beacon Calido Tier Shade in Raffia centered over Dining Table (x = 18.45, z = -2.05)
      {
        const dx = 18.45, dz = -2.05, ceilY = rakedUnderY(dz), shadeY = 1.90;
        const matRaffia = wovenMaterial(true);
        const binding = new THREE.MeshStandardMaterial({color:0xa97d4c,roughness:0.8});
        for (const [r,dy] of [[0.27,0.17],[0.29,0.01],[0.22,-0.13]]) {
          const edge = new THREE.Mesh(new THREE.TorusGeometry(r,0.005,6,48), binding);
          edge.rotation.x = Math.PI/2;
          edge.position.set(dx,shadeY+dy,dz);
          group.add(edge);
        }
        const matBulb = new THREE.MeshStandardMaterial({
          color: 0xfff3de, emissive: 0xffc680, emissiveIntensity: 1.6, roughness: 0.3,
        });
        // Two-tier woven raffia drum shades
        const upperTier = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.16, 40, 1, true), matRaffia);
        upperTier.position.set(dx, shadeY + 0.09, dz);
        group.add(upperTier);
        const lowerTier = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.16, 40, 1, true), matRaffia);
        lowerTier.position.set(dx, shadeY - 0.05, dz);
        group.add(lowerTier);
        upperTier.castShadow = lowerTier.castShadow = true;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 18, 14), matBulb);
        bulb.position.set(dx, shadeY + 0.02, dz);
        group.add(bulb);
        // Suspension cord + ceiling canopy
        const cordH = Math.max(0.1, ceilY - (shadeY + 0.16));
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, cordH, 8), matFrame);
        cord.position.set(dx, shadeY + 0.16 + cordH / 2, dz);
        group.add(cord);
        const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 20), matFrame);
        canopy.position.set(dx, ceilY - 0.01, dz);
        canopy.rotation.x = rakedTilt;
        group.add(canopy);
        lighting?.onMoodChange?.((mood) => {
          matRaffia.emissiveIntensity = mood === "dusk" ? 0.75 : mood === "golden" ? 0.35 : 0.06;
          matBulb.emissiveIntensity = mood === 'dusk' ? 2.4 : mood === 'golden' ? 1.5 : 0.3;
        });
      }

      // 2) Kitchen Peninsula Light: Beacon Strix III 1.8m Timber Shade in Oak (x = 15.36, z = -1.715)
      {
        const px = 15.36, pz = -1.715, barY = 1.92;
        const matStrixLED = new THREE.MeshStandardMaterial({
          color: 0xfff5e4, emissive: 0xffcb88, emissiveIntensity: 1.5, roughness: 0.25,
        });
        // 1.8m Oak linear timber housing + underside LED diffuser
        const housing = new RoundedBoxGeometry(0.068, 0.065, 1.80, 2, 0.005);
        const {position, uv} = housing.attributes;
        for (let i=0; i<position.count; i++) {
          uv.setXY(i, 0.5+(position.getX(i)+position.getY(i))*6, 0.5+position.getZ(i)/1.8);
        }
        const pendantOak = diningOak.clone();
        pendantOak.color.setHex(0xab8055);
        const body = new THREE.Mesh(housing, pendantOak);
        body.position.set(px, barY, pz);
        body.castShadow = true;
        group.add(body);
        addBox(0.036, 0.008, 1.74, px, barY - 0.031, pz, matStrixLED);
        // Twin suspension wires up to raked ceiling
        for (const dz of [-0.65, 0.65]) {
          const cz = pz + dz, ceilY = rakedUnderY(cz);
          const wireH = Math.max(0.1, ceilY - (barY + 0.03));
          const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, wireH, 8), matFrame);
          wire.position.set(px, barY + 0.03 + wireH / 2, cz);
          group.add(wire);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 16), matFrame);
          cap.position.set(px, ceilY - 0.008, cz);
          cap.rotation.x = rakedTilt;
          group.add(cap);
        }
        lighting?.onMoodChange?.((mood) => {
          matStrixLED.emissiveIntensity = mood === 'dusk' ? 2.2 : mood === 'golden' ? 1.4 : 0.25;
        });
      }
      const hrvOutlets = [
        [118, 100], [297, 236], [505, 97], [785, 258], [985, 170],
        [205, 538], [485, 572], [745, 575], [978, 540], [1117, 555],
        [1270, 575], [1555, 300], [1555, 575],
      ];
      for (const [px, py] of hrvOutlets) {
        const g = mountCeiling('HRV_Ceiling_Outlet', px, py);
        // 220 x 220 square grille (distinct from round lights / Wi-Fi)
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.22), matVent);
        plate.position.y = -0.006;
        g.add(plate);
        for (let k = -3; k <= 3; k++) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.004, 0.008), matVentGrille);
          slat.position.set(0, -0.014, k * 0.024);
          g.add(slat);
          const slatTop = slat.clone();
          slatTop.position.y = 0.002; // slats visible from above too
          g.add(slatTop);
        }
      }
      // Kept in the main group (not roofGroup) so the layout stays visible as dots from
      // above in No Roof / dollhouse mode, like the earlier ad-hoc discs were.
      group.add(fixtures);
    }
  }

  // 7. MONUMENT CORRUGATED COLORBOND CUSTOM ORB SKILLION ROOF + RIDGE CAP
  {
    const pitchMain = (10.0 * Math.PI) / 180;
    const pitchGar = (13.0 * Math.PI) / 180;
    const cosM = Math.cos(pitchMain);

    function addRoofPlane(x0, x1, z0, z1, yAtZ0, pitchRad, thickness = 0.24) {
      const w = x1 - x0;
      const runZ = z1 - z0;
      const slopeLen = Math.abs(runZ) / Math.cos(pitchRad);

      const rShape = new THREE.Shape();
      rShape.moveTo(0, 0);
      rShape.lineTo(w, 0);
      rShape.lineTo(w, slopeLen);
      rShape.lineTo(0, slopeLen);
      rShape.closePath();

      const geo = new THREE.ExtrudeGeometry(rShape, { depth: thickness, bevelEnabled: false });
      const posAttr = geo.attributes.position;
      const uvAttr = geo.attributes.uv;
      for (let i = 0; i < posAttr.count; i++) {
        // 0.35 tiles per meter * 12 ribs = ~4.2 bold ribs per meter (crisp & visible from drone!)
        uvAttr.setXY(i, posAttr.getX(i) * 0.35, posAttr.getY(i) * 0.35);
      }
      const mesh = new THREE.Mesh(geo, [matRoof, matFascia]);
      mesh.position.set(x0, yAtZ0, z0);
      mesh.rotation.x = runZ > 0 ? Math.PI / 2 + pitchRad : -Math.PI / 2 - pitchRad;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      roofGroup.add(mesh);

      // Dark charcoal lined soffit underside
      const ySoffitStart = runZ > 0 ? yAtZ0 - thickness - 0.01 : yAtZ0 - 0.01;
      const soffit = new THREE.Mesh(new THREE.PlaneGeometry(w, slopeLen), matSoffit);
      soffit.position.set(
        x0 + w / 2,
        ySoffitStart - (Math.sin(pitchRad) * slopeLen) / 2,
        (z0 + z1) / 2
      );
      soffit.rotation.x = Math.PI / 2 + (runZ > 0 ? pitchRad : -pitchRad);
      roofGroup.add(soffit);
      return mesh;
    }

    addRoofPlane(-0.55, 20.65, -8.25, 0.55, mainRoofY(-8.25) + 0.22, pitchMain, 0.26);
    addRoofPlane(12.85, 20.65, 0.50, 2.75, mainRoofY(0.50) + 0.22, pitchMain, 0.26);
    // Garage 13° roof: since runZ < 0 extrudes upward by thickness (0.24m), start at 4.65 - 0.02
    // so its top surface meets the main roof ridge FLUSH at 4.87 and sits tightly onto the garage walls!
    addRoofPlane(-0.55, 6.95, -8.20, -14.65, 4.65 - 0.02, pitchGar, 0.24);

    // Crisp Monument Ridge Cap flush where 10° Main Roof meets 13° Garage Roof
    addBox(7.60, 0.10, 0.36, 3.20, 4.65 + 0.23, -8.22, matFascia, true, true, roofGroup);

    // Bold Monument Fascia / Bargeboard Aprons (chamfered folded steel, no shiny corrugated roof texture on fascia!)
    const neLen = (2.75 - -8.25) / cosM;
    const neFascia = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.34, neLen, 2, 0.008), matFascia);
    neFascia.position.set(20.66, (mainRoofY(-8.25) + mainRoofY(2.75)) / 2 + 0.08, (-8.25 + 2.75) / 2);
    neFascia.rotation.x = pitchMain;
    neFascia.castShadow = true;
    neFascia.receiveShadow = true;
    roofGroup.add(neFascia);

    // Folded bargeboard top capping lip along NE raked edge
    const neCap = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.036, neLen + 0.04, 2, 0.005), matFlashing);
    neCap.position.set(20.66, (mainRoofY(-8.25) + mainRoofY(2.75)) / 2 + 0.255, (-8.25 + 2.75) / 2);
    neCap.rotation.x = pitchMain;
    neCap.castShadow = true;
    roofGroup.add(neCap);

    // High NW fascia + folded barge cap
    const nwFascia = new THREE.Mesh(new RoundedBoxGeometry(21.30, 0.34, 0.12, 2, 0.008), matFascia);
    nwFascia.position.set(10.05, mainRoofY(-8.25) + 0.08, -8.26);
    nwFascia.castShadow = true;
    nwFascia.receiveShadow = true;
    roofGroup.add(nwFascia);

    // SE lower fascias (over deck & main SE wall) — matte Colorbond fascia + Squareline eaves gutters!
    const deckFascia = new THREE.Mesh(new RoundedBoxGeometry(7.88, 0.34, 0.12, 2, 0.008), matFascia);
    deckFascia.position.set(16.75, mainRoofY(2.75) + 0.08, 2.76);
    deckFascia.castShadow = true;
    deckFascia.receiveShadow = true;
    roofGroup.add(deckFascia);

    const seFascia = new THREE.Mesh(new RoundedBoxGeometry(13.48, 0.32, 0.12, 2, 0.008), matFascia);
    seFascia.position.set(6.15, mainRoofY(0.55) + 0.08, 0.56);
    seFascia.castShadow = true;
    seFascia.receiveShadow = true;
    roofGroup.add(seFascia);

    // Colorbond Squareline Eaves Gutters (115mm x 85mm) along SE deck eave, main SE eave, and NW garage eave
    const addGutter = (w, x, y, z) => {
      const g = new THREE.Mesh(new RoundedBoxGeometry(w, 0.095, 0.125, 2, 0.006), matFlashing);
      g.position.set(x, y, z);
      g.castShadow = true;
      g.receiveShadow = true;
      roofGroup.add(g);
    };
    addGutter(7.94, 16.75, mainRoofY(2.75) + 0.05, 2.88);
    addGutter(13.54, 6.15, mainRoofY(0.55) + 0.05, 0.68);
    addGutter(7.56, 3.20, garageRoofY(-14.65) + 0.05, -14.74);

    // Architectural Rectangular Colorbond Downpipes (100x50mm) + wall straps (connect eaves gutters cleanly to ground!)
    const addDownpipe = (x, wallZ, eaveY, gutterZ) => {
      const groundY = terrainHeight(x, wallZ) - 0.18;
      const pipeH = Math.max(0.8, eaveY - 0.25 - groundY);
      // Vertical shaft flush-mounted 35mm off wall
      const shaft = new THREE.Mesh(new RoundedBoxGeometry(0.095, pipeH, 0.055, 2, 0.005), matFlashing);
      shaft.position.set(x, groundY + pipeH / 2, wallZ);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      group.add(shaft);
      // Swan-neck offset connecting eaves gutter back to wall shaft
      const dz = gutterZ - wallZ;
      const neckLen = Math.hypot(dz, 0.26);
      const neck = new THREE.Mesh(new RoundedBoxGeometry(0.092, 0.054, neckLen, 2, 0.004), matFlashing);
      neck.position.set(x, eaveY - 0.12, (wallZ + gutterZ) / 2);
      neck.rotation.x = Math.atan2(0.26, dz);
      neck.castShadow = true;
      roofGroup.add(neck);
      // 3 architectural wall mounting clips along the shaft
      for (const frac of [0.22, 0.55, 0.85]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.026, 0.072), matFrame);
        strap.position.set(x, groundY + pipeH * frac, wallZ);
        group.add(strap);
      }
    };
    addDownpipe(13.02, 0.06, mainRoofY(0.55) + 0.02, 0.68);
    addDownpipe(0.14, 0.06, mainRoofY(0.55) + 0.02, 0.68);
    addDownpipe(6.42, -14.18, garageRoofY(-14.65) + 0.02, -14.74);

    // Subtle Monument Aluminium External Corner Angles (kills razor-sharp 90° cladding corner intersections)
    for (const [cx, cz, topY] of [
      [20.01, -6.69, mainWallTopY(-6.68)],
      [20.01, 0.01, mainWallTopY(0.0)],
      [-0.01, 0.01, mainWallTopY(0.0)],
      [-0.01, -8.05, mainWallTopY(-8.04)],
      [6.49, -14.14, garageRoofY(-14.13)],
      [-0.01, -14.14, garageRoofY(-14.13)],
    ]) {
      const botY = Math.min(-0.18, terrainHeight(cx, cz) - 0.10);
      const ch = Math.max(1.0, topY - botY);
      const trim = new THREE.Mesh(new RoundedBoxGeometry(0.048, ch, 0.048, 2, 0.006), matFlashing);
      trim.position.set(cx, botY + ch / 2, cz);
      trim.castShadow = true;
      trim.receiveShadow = true;
      group.add(trim);
    }

    // Recessed matte-black downlight bezels + warm LED baffles evenly spaced along the deck eaves (x = 13.15..20.00)
    for (const [lx, lz] of [[14.86, 1.30], [18.29, 1.30]]) {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.018, 18), matFrame);
      bezel.position.set(lx, mainRoofY(lz) - 0.068, lz);
      roofGroup.add(bezel);
      const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.012, 16), matWarmLED);
      puck.position.set(lx, mainRoofY(lz) - 0.074, lz);
      roofGroup.add(puck);
      lighting?.addWarmLight([lx, mainRoofY(lz) - 0.18, lz], 1.65, 6.4, 0xffc58f);
    }
  }

  // 8. Elevated Spotted-Gum Timber Deck (Original Plan Length x=13.15..20.0, 2.28m deep) + Semi-Frameless Glass Balustrade + Outer Stair Rail
  {
    const deckX0 = 13.15;
    const deckX1 = 20.0;
    const deckW = deckX1 - deckX0;
    const deckD = 2.28;
    const deckY = -0.02;

    // Decking boards (30mm thick) + chamfered fascia edge trim; underlying 190x45 joists, 200 PFC bearer & c1 89x3.5 SHS posts are in subfloor.js!
    const deckTop = new THREE.Mesh(new RoundedBoxGeometry(deckW, 0.036, deckD, 2, 0.005), matTimber);
    deckTop.position.set((deckX0 + deckX1) / 2, deckY - 0.018, deckD / 2);
    deckTop.castShadow = true;
    deckTop.receiveShadow = true;
    group.add(deckTop);
    const deckFrontTrim = new THREE.Mesh(new RoundedBoxGeometry(deckW + 0.04, 0.22, 0.042, 2, 0.005), matTimber);
    deckFrontTrim.position.set((deckX0 + deckX1) / 2, deckY - 0.12, deckD + 0.01);
    deckFrontTrim.castShadow = true;
    deckFrontTrim.receiveShadow = true;
    group.add(deckFrontTrim);
    addBox(0.04, 0.22, deckD, deckX0, deckY - 0.12, deckD / 2, matTimber);
    addBox(0.04, 0.22, deckD, deckX1, deckY - 0.12, deckD / 2, matTimber);

    // Semi-Frameless Crystal-Clear Toughened Glass Deck Balustrade with Black Top Frame (1020mm high)
    const matBalGlass = new THREE.MeshPhysicalMaterial({
      color: 0xdcf0ff,
      roughness: 0.02,
      metalness: 0.02,
      transparent: true,
      opacity: 0.11,
      reflectivity: 0.9,
      clearcoat: 0.9,
      clearcoatRoughness: 0.03,
      envMapIntensity: 0.85,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    const railH = 1.02;
    const glassBot = 0.06;
    const glassH = railH - glassBot - 0.025;
    const glassMidY = deckY + glassBot + glassH / 2;

    // SE front semi-frameless glass balustrade (x = 13.15..20.0, z = deckD - 0.04)
    const railPostXs = [13.20, 14.88, 16.56, 18.24, 19.95];
    for (const rx of railPostXs) {
      addBox(0.042, railH, 0.042, rx, deckY + railH / 2, deckD - 0.04, matFrame);
    }
    // Crisp black top frame handrail
    addBox(deckW, 0.042, 0.062, (deckX0 + deckX1) / 2, deckY + railH, deckD - 0.04, matFrame);
    // Toughened glass panels + black base spigots between each post pair
    for (let i = 0; i < railPostXs.length - 1; i++) {
      const xA = railPostXs[i] + 0.032;
      const xB = railPostXs[i + 1] - 0.032;
      const pw = xB - xA;
      const pmx = (xA + xB) / 2;
      addBox(pw, glassH, 0.012, pmx, glassMidY, deckD - 0.04, matBalGlass, false, false);
      // Two sleek black base spigots per panel
      addBox(0.045, 0.11, 0.045, xA + pw * 0.22, deckY + 0.055, deckD - 0.04, matFrame);
      addBox(0.045, 0.11, 0.045, xA + pw * 0.78, deckY + 0.055, deckD - 0.04, matFrame);
    }

    // NE side return semi-frameless glass balustrade (x = 19.95, z = 0..deckD)
    const nePostZs = [0.06, deckD / 2, deckD - 0.04];
    addBox(0.042, railH, 0.042, 19.95, deckY + railH / 2, deckD / 2, matFrame);
    addBox(0.062, 0.042, deckD, 19.95, deckY + railH, deckD / 2, matFrame);
    for (let i = 0; i < nePostZs.length - 1; i++) {
      const zA = nePostZs[i] + 0.032;
      const zB = nePostZs[i + 1] - 0.032;
      const pd = zB - zA;
      const pmz = (zA + zB) / 2;
      addBox(0.012, glassH, pd, 19.95, glassMidY, pmz, matBalGlass, false, false);
      addBox(0.045, 0.11, 0.045, 19.95, deckY + 0.055, zA + pd * 0.25, matFrame);
      addBox(0.045, 0.11, 0.045, 19.95, deckY + 0.055, zA + pd * 0.75, matFrame);
    }

    // SW side return semi-frameless glass balustrade on house-wall side (z = 0.04..1.08)
    addBox(0.042, railH, 0.042, deckX0 + 0.04, deckY + railH / 2, 1.08, matFrame);
    addBox(0.062, 0.042, 1.06, deckX0 + 0.04, deckY + railH, 0.56, matFrame);
    addBox(0.012, glassH, 0.98, deckX0 + 0.04, glassMidY, 0.56, matBalGlass, false, false);
    addBox(0.045, 0.11, 0.045, deckX0 + 0.04, deckY + 0.055, 0.30, matFrame);
    addBox(0.045, 0.11, 0.045, deckX0 + 0.04, deckY + 0.055, 0.82, matFrame);

    const stepCount = 5;
    const stepW = 1.10;
    const stepZ = 1.66; // Outer-side steps (z = 1.11..2.21) for direct open flow past the couch
    const startX = deckX0;
    const endGroundY = terrainHeight(startX - 1.80, stepZ);
    const totalDrop = deckY - endGroundY;
    const rise = totalDrop / stepCount;
    const run = 0.34;

    for (let i = 0; i < stepCount; i++) {
      const sx = startX - (i + 0.5) * run;
      const sy = deckY - (i + 1) * rise;
      const tread = new THREE.Mesh(new RoundedBoxGeometry(run + 0.04, 0.052, stepW, 2, 0.006), matTimber);
      tread.position.set(sx, sy, stepZ);
      tread.castShadow = true;
      tread.receiveShadow = true;
      group.add(tread);
      addBox(0.03, rise, stepW, sx + run * 0.45, sy + rise / 2, stepZ, matTimberV);
      addBox(0.018, 0.014, stepW * 0.62, sx - run * 0.38, sy - 0.035, stepZ, matWarmLED, false, false);
    }
    // Chamfered concrete landing pad at foot of deck stairs so stringers terminate on masonry, not raw dirt!
    const landingPad = new THREE.Mesh(
      new RoundedBoxGeometry(0.92, 0.14, stepW + 0.24, 2, 0.014),
      matConcreteBench
    );
    landingPad.position.set(startX - stepCount * run - 0.34, endGroundY - 0.04, stepZ);
    landingPad.castShadow = true;
    landingPad.receiveShadow = true;
    group.add(landingPad);
    // Steel post base plate at bottom of stair balustrade post
    const postBasePlate = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.014, 0.11, 2, 0.003), matFlashing);
    postBasePlate.position.set(startX - stepCount * run, endGroundY + 0.012, stepZ + stepW / 2 + 0.025);
    group.add(postBasePlate);
    const strLen = Math.hypot(stepCount * run, totalDrop) + 0.18;
    const strAng = Math.atan2(totalDrop, stepCount * run);
    for (const sz of [stepZ - stepW / 2 - 0.025, stepZ + stepW / 2 + 0.025]) {
      const str = new THREE.Mesh(new THREE.BoxGeometry(strLen, 0.24, 0.055), matTimber);
      str.position.set(startX - (stepCount * run) / 2, deckY - totalDrop / 2 - 0.06, sz);
      str.rotation.z = strAng;
      str.castShadow = true;
      str.receiveShadow = true;
      group.add(str);
    }

    // Matching semi-frameless glass + black top-rail balustrade on the OUTER downhill side of the stairs
    // Uses a true vertical-edged parallelogram Shape so the glass fits 100% flush between the vertical posts!
    {
      const railZ = stepZ + stepW / 2 + 0.025; // aligned with outer stair stringer (~z = 2.235)
      const stairRun = stepCount * run;
      const topX = startX + 0.05;
      const botX = startX - stairRun;
      const topRailY = deckY + railH;           // connects smoothly to deck corner post (1.02m)
      const botRailY = endGroundY + 0.90;       // 900mm above bottom step (>= 865mm min!)
      const botPostH = 0.90;

      // Bottom black steel stair rail post
      addBox(0.042, botPostH, 0.042, botX, endGroundY + botPostH / 2, railZ, matFrame);

      // Sloped black top handrail from deck corner post down to bottom stair post
      const rDx = topX - botX;
      const rDy = topRailY - botRailY;
      const rLen = Math.hypot(rDx, rDy);
      const rAng = Math.atan2(rDy, rDx);
      const stairTopRail = new THREE.Mesh(new THREE.BoxGeometry(rLen + 0.04, 0.042, 0.062), matFrame);
      stairTopRail.position.set((topX + botX) / 2, (topRailY + botRailY) / 2, railZ);
      stairTopRail.rotation.z = rAng;
      stairTopRail.castShadow = true;
      group.add(stairTopRail);

      // Thin tensioned stainless-steel wire balustrade (9 wires @ 80mm vertical spacing per NCC 2022 Part 11.3!)
      const matWire = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.25, metalness: 0.90 });
      const wireCount = 9;
      for (let w = 1; w <= wireCount; w++) {
        const drop = w * 0.085;
        const p0 = new THREE.Vector3(botX, botRailY - drop, railZ);
        const p1 = new THREE.Vector3(topX, topRailY - drop, railZ);
        const dir = new THREE.Vector3().subVectors(p1, p0);
        const wLen = dir.length();
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, wLen, 6), matWire);
        wire.position.copy(p0).addScaledVector(dir, 0.5);
        wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        group.add(wire);
      }
    }

    // Gas BBQ (owner, replacing the charcoal kamado): 3-burner hooded trolley, 1.26 m over the side shelves.
    // At the open NE end of the deck facing -X, clear of the sliding door (W1).
    {
      const bbq = new THREE.Group();
      bbq.name = 'Gas_BBQ';
      bbq.position.set(19.42, deckY, 1.05);
      bbq.rotation.y = -Math.PI / 2; // local +z is the cook's side
      const matBody = new THREE.MeshStandardMaterial({ color: 0x202225, roughness: 0.5, metalness: 0.35 });
      const matHood = new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.26, metalness: 0.3 });
      const matSteel = new THREE.MeshStandardMaterial({ color: 0xb9bec2, roughness: 0.34, metalness: 0.85 });
      const add = (geometry, mat, x, y, z) => {
        const m = new THREE.Mesh(geometry, mat);
        m.position.set(x, y, z);
        m.castShadow = m.receiveShadow = true;
        bbq.add(m);
        return m;
      };
      const box = (w, h, d, x, y, z, mat, r = 0.006) => add(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z);
      const bar = (r, len, x, y, z, mat, axis) => {
        const g = new THREE.CylinderGeometry(r, r, len, 20);
        if (axis === 'x') g.rotateZ(Math.PI / 2);
        if (axis === 'z') g.rotateX(Math.PI / 2);
        return add(g, mat, x, y, z);
      };
      for (const x of [-0.29, 0.29]) for (const z of [-0.19, 0.19]) {
        bar(0.035, 0.026, x, 0.035, z, matBody, 'x');
        box(0.03, 0.04, 0.04, x, 0.085, z, matFrame, 0.004);
      }
      // Cupboard for the gas bottle, two doors with steel pulls
      box(0.68, 0.56, 0.46, 0, 0.38, 0, matBody);
      for (const side of [-1, 1]) {
        box(0.332, 0.53, 0.016, side * 0.169, 0.38, 0.237, matBody, 0.004);
        bar(0.006, 0.20, side * 0.035, 0.50, 0.262, matSteel);
      }
      // Firebox, sloping control panel and three burner knobs
      box(0.72, 0.18, 0.50, 0, 0.75, 0, matBody);
      const panel = new THREE.Group();
      panel.position.set(0, 0.75, 0.265);
      panel.rotation.x = -0.22;
      bbq.add(panel);
      const face = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.13, 0.03, 2, 0.006), matSteel);
      face.castShadow = true;
      panel.add(face);
      for (const x of [-0.21, 0, 0.21]) {
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.006, 32).rotateX(Math.PI / 2), matBody);
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.03, 32).rotateX(Math.PI / 2), matBody);
        const mark = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.018, 0.002), matSteel);
        skirt.position.set(x, 0, 0.018);
        knob.position.set(x, 0, 0.034);
        mark.position.set(x, 0.01, 0.05);
        panel.add(skirt, knob, mark);
      }
      // Hood: rounded front, flat back, closed
      const profile = new THREE.Shape();
      profile.moveTo(-0.25, 0);
      profile.lineTo(0.25, 0);
      profile.lineTo(0.25, 0.08);
      profile.bezierCurveTo(0.25, 0.22, 0.12, 0.30, -0.04, 0.30);
      profile.lineTo(-0.19, 0.30);
      profile.quadraticCurveTo(-0.25, 0.30, -0.25, 0.24);
      profile.closePath();
      const hood = new THREE.ExtrudeGeometry(profile, {
        depth: 0.70, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 24,
      });
      hood.translate(0, 0, -0.35).rotateY(-Math.PI / 2);
      add(hood, matHood, 0, 0.85, 0);
      bar(0.011, 0.56, 0, 0.945, 0.305, matSteel, 'x');
      for (const x of [-0.24, 0.24]) bar(0.007, 0.06, x, 0.945, 0.275, matSteel, 'z');
      const gauge = bar(0.034, 0.012, 0, 1.100, 0.172, matSteel, 'z');
      gauge.rotation.x = -0.95; // square to the curve of the hood
      // Side shelves
      for (const side of [-1, 1]) {
        box(0.26, 0.025, 0.44, side * 0.50, 0.835, 0, matSteel);
        box(0.20, 0.03, 0.03, side * 0.46, 0.807, 0.12, matBody);
      }
      group.add(bbq);
    }

    // Outdoor bar along the outer balustrade, facing the view, with two bar chairs (owner)
    {
      // between the roof post at x 16.55 and the BBQ, which keeps 1.1 m of standing room
      const barX = 17.35, barZ = 2.02, barW = 1.40, barD = 0.36, barH = 1.05;
      const top = new THREE.Mesh(new RoundedBoxGeometry(barW, 0.036, barD, 2, 0.006), matTimber);
      top.name = 'Deck_Bar';
      top.position.set(barX, deckY + barH - 0.018, barZ);
      top.castShadow = top.receiveShadow = true;
      group.add(top);
      const legH = barH - 0.036;
      for (const side of [-1, 1]) {
        const lx = barX + side * (barW / 2 - 0.08);
        for (const dz of [-0.13, 0.13]) addBox(0.035, legH, 0.035, lx, deckY + legH / 2, barZ + dz, matFrame);
        addBox(0.035, 0.035, 0.225, lx, deckY + legH - 0.0175, barZ, matFrame);
        addBox(0.035, 0.035, 0.225, lx, deckY + 0.0175, barZ, matFrame);
      }
      addBox(barW - 0.195, 0.035, 0.035, barX, deckY + legH - 0.0175, barZ + 0.13, matFrame);
      addBarStools(group, matTimber, matFrame, barX,
        [[1.70, Math.PI / 2 + 0.06, barX - 0.32], [1.68, Math.PI / 2 - 0.09, barX + 0.32]],
        { seatHeight: 0.75, floor: deckY, back: true });
    }

    // Outdoor Lounge Couch (3-seater timber-frame + warm linen cushions) tucked neatly in the covered west nook (x=13.45..15.60)
    // Backed against the SE house wall (z=0.56) facing out through the crystal-clear glass balustrade!
    {
      const matOutdoorCushion = new THREE.MeshStandardMaterial({ color: 0xc8bfb2, roughness: 0.92 });
      const matThrowPillow = new THREE.MeshStandardMaterial({ color: 0x9b6446, roughness: 0.90 }); // Warm Tasmanian terracotta accent
      const cx = 14.48;
      const cz = 0.56;
      const cw = 1.80;
      const cd = 0.86;
      // Timber/black-steel slatted base frame + 4 legs
      addBox(cw, 0.08, cd, cx, deckY + 0.24, cz, matTimber);
      for (const lx of [cx - cw / 2 + 0.08, cx + cw / 2 - 0.08]) {
        for (const lz of [cz - cd / 2 + 0.08, cz + cd / 2 - 0.08]) {
          addBox(0.055, 0.22, 0.055, lx, deckY + 0.11, lz, matFrame);
        }
      }
      // Timber armrests (left & right) + slatted timber backrest
      addBox(0.08, 0.38, cd, cx - cw / 2 + 0.04, deckY + 0.45, cz, matTimber);
      addBox(0.08, 0.38, cd, cx + cw / 2 - 0.04, deckY + 0.45, cz, matTimber);
      addBox(cw, 0.48, 0.06, cx, deckY + 0.50, cz - cd / 2 + 0.03, matTimber);
      // 3 plump chamfered seat cushions + 3 angled back cushions
      const segW = (cw - 0.22) / 3;
      for (let i = 0; i < 3; i++) {
        const sx = cx - (cw - 0.22) / 2 + segW * (i + 0.5);
        const sc = new THREE.Mesh(new RoundedBoxGeometry(segW - 0.025, 0.14, cd - 0.14, 3, 0.032), matOutdoorCushion);
        sc.position.set(sx, deckY + 0.35, cz + 0.03);
        sc.castShadow = true;
        sc.receiveShadow = true;
        group.add(sc);
        const bc = new THREE.Mesh(new RoundedBoxGeometry(segW - 0.03, 0.38, 0.15, 3, 0.036), matOutdoorCushion);
        bc.position.set(sx, deckY + 0.58, cz - cd / 2 + 0.17);
        bc.rotation.x = -0.14;
        bc.castShadow = true;
        bc.receiveShadow = true;
        group.add(bc);
      }
      // Two warm terracotta accent throw cushions
      for (const px of [cx - 0.66, cx + 0.66]) {
        const pil = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.30, 0.10, 3, 0.038), matThrowPillow);
        pil.position.set(px, deckY + 0.54, cz - 0.14);
        pil.rotation.set(-0.18, px < cx ? 0.35 : -0.35, 0.08);
        pil.castShadow = true;
        group.add(pil);
      }
    }
  }

  mapPlaster(group, matInteriorWall, matInteriorCeiling);
  return group;
}
