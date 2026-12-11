import * as THREE from 'three';
import { lotBoundary } from './siteLayout.js';
import {
  lawnOutline, houseBed, gardenPath, firepitOutline,
  frontGarden, cornerDrifts, drivewayFenceStrip, skirtPlantStrip, entryWallMulch,
} from './gardenLayout.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function toTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createLeafClusterTexture(seed, leafColors, twigColor = '#4e463d') {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = seededRand(seed);
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = twigColor;
  ctx.lineCap = 'round';
  const branches = [
    [128, 242, 128, 38],
    [128, 192, 50, 74],
    [128, 178, 208, 66],
    [128, 132, 66, 40],
    [128, 126, 192, 42],
  ];
  for (const [x0, y0, x1, y1] of branches) {
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + (rng() - 0.5) * 18, (y0 + y1) / 2, x1, y1);
    ctx.stroke();

    const count = 10;
    for (let i = 0; i < count; i++) {
      const t = 0.14 + 0.86 * (i / (count - 1));
      const lx = x0 + (x1 - x0) * t + (rng() - 0.5) * 26;
      const ly = y0 + (y1 - y0) * t + (rng() - 0.5) * 22;
      const ang = Math.atan2(y1 - y0, x1 - x0) + (rng() - 0.5) * 1.9;
      const len = 18 + rng() * 16;
      const wid = 6 + rng() * 5.5;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = leafColors[Math.floor(rng() * leafColors.length)];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
      ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft, feathery alpha-tested Pennisetum / Poa plume & grass tuft texture
 * (replaces angular white origami-ribbon plumes with realistic feathery botanical tufts).
 */
function createFeatheryGrassTexture(seed) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = seededRand(seed);
  ctx.clearRect(0, 0, 256, 256);

  // Arching olive-green blades radiating from base (128, 252)
  const bladeCols = ['#4d613b', '#5d7347', '#3f5231', '#6d7c4c', '#82774c'];
  for (let i = 0; i < 42; i++) {
    const spread = (rng() - 0.5) * 235;
    const h = 90 + rng() * 140;
    ctx.strokeStyle = bladeCols[Math.floor(rng() * bladeCols.length)];
    ctx.lineWidth = 2.0 + rng() * 2.2;
    ctx.beginPath();
    ctx.moveTo(128 + (rng() - 0.5) * 24, 254);
    ctx.quadraticCurveTo(128 + spread * 0.45, 254 - h * 0.85, 128 + spread, 254 - h * (0.45 + rng() * 0.45));
    ctx.stroke();
  }

  // Soft feathery golden-cream fountain grass plumes arching gracefully
  const plumeCols = ['#d9c7a4', '#e3d5b7', '#c8b38c', '#ede2cb'];
  for (let p = 0; p < 8; p++) {
    const spread = (p / 7 - 0.5) * 200 + (rng() - 0.5) * 22;
    const tipX = 128 + spread;
    const tipY = 30 + rng() * 55;
    const ctrlX = 128 + spread * 0.42;
    const ctrlY = 75 + rng() * 35;

    // Fine stem
    ctx.strokeStyle = '#9c8c68';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(128, 250);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.stroke();

    // Feathery fuzzy bristles along upper 45% of plume
    for (let k = 0; k < 28; k++) {
      const t = 0.52 + 0.48 * (k / 27);
      const mt = 1 - t;
      const px = mt * mt * 128 + 2 * mt * t * ctrlX + t * t * tipX;
      const py = mt * mt * 250 + 2 * mt * t * ctrlY + t * t * tipY;
      const w = Math.sin(((t - 0.52) / 0.48) * Math.PI) * 18 + 3;
      ctx.strokeStyle = plumeCols[Math.floor(rng() * plumeCols.length)];
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px - w * 0.6, py + (rng() - 0.5) * 5);
      ctx.lineTo(px + w * 0.6, py - (rng() - 0.5) * 6);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a unified 2048x2048 world-space terrain albedo + bump map covering [-40..60, -44..46]
 * painting dry golden-olive Tasmanian pasture, distinct winding ochre-grey crushed-granite gravel paths,
 * firepit courtyard, and rich dark espresso eucalyptus bark mulch beds with ZERO z-fighting!
 */
export function createTerrainSplatTextures() {
  const W = 2048;
  const H = 2048;
  const c = makeCanvas(W, H);
  const b = makeCanvas(1024, 1024);
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');
  const rng = seededRand(7777);

  // World bounds mapped to [0..W, 0..H]: x in [-40..60] (span 100), z in [-44..46] (span 90)
  const X0 = -40, XSpan = 100;
  const Z0 = -44, ZSpan = 90;
  const toU = (x) => ((x - X0) / XSpan) * W;
  const toV = (z) => ((z - Z0) / ZSpan) * H;

  // 1. Base: Dry golden-olive Tasmanian hillside pasture (multi-scale organic patches, zero grid tiling!)
  ctx.fillStyle = '#928554';
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#7e7e7e';
  bctx.fillRect(0, 0, 1024, 1024);

  const pastureCols = ['#a3945d', '#807a49', '#b09f67', '#6e7042', '#baaa70', '#887f4d'];
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = pastureCols[Math.floor(rng() * pastureCols.length)];
    ctx.globalAlpha = 0.20;
    ctx.beginPath();
    ctx.arc(rng() * W, rng() * H, 25 + rng() * 110, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.45;
  for (let i = 0; i < 70000; i++) {
    ctx.fillStyle = pastureCols[Math.floor(rng() * pastureCols.length)];
    ctx.fillRect(rng() * W, rng() * H, 2 + rng() * 4, 2 + rng() * 4);
  }
  ctx.globalAlpha = 1.0;

  // Helper to fill a world-space polygon with textured material
  const tracePoly = (context, pts, scale = 1) => {
    context.beginPath();
    context.moveTo(toU(pts[0][0]) * scale, toV(pts[0][1]) * scale);
    for (let i = 1; i < pts.length; i++) {
      context.lineTo(toU(pts[i][0]) * scale, toV(pts[i][1]) * scale);
    }
    context.closePath();
  };

  // 2. Dark Eucalyptus Bark Mulch Base inside the fenced lot (then carved cleanly by lush green lawn,
  //    low-maintenance SW side crushed-stone utility strip, and cool silver-grey paths so mulch ONLY remains
  //    in the slim planted native garden beds!)
  const lotInterior = lotBoundary;

  // Fill lot interior with natural weathered eucalyptus bark mulch first (for slim perimeter native beds)
  ctx.save();
  tracePoly(ctx, lotInterior, 1);
  ctx.clip();
  ctx.fillStyle = '#3f2f22';
  ctx.fillRect(0, 0, W, H);
  const mulchCols = ['#4b392a', '#35261b', '#564231', '#2e2117', '#5f4936', '#433224'];
  for (let i = 0; i < 45000; i++) {
    const px = toU(-11 + rng() * 43);
    const py = toV(-22 + rng() * 36);
    ctx.fillStyle = mulchCols[Math.floor(rng() * mulchCols.length)];
    ctx.fillRect(px, py, 2 + rng() * 5, 1.5 + rng() * 3.5);
  }
  ctx.restore();

  // 3. Carve crisp, winding cool light silver-grey Crushed-Granite Paths, Firepit Nook & Natural Green Lawn!
  //    (Inspired by hero-v1.webp & Nativegardenwithwindingpat.jpg)
  const drawGravelPath = (pts, widthMeters) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const pxW = (widthMeters / XSpan) * W;

    // Subtle dark corten/shadow border edge
    ctx.strokeStyle = '#817768';
    ctx.lineWidth = pxW + 4;
    ctx.beginPath();
    ctx.moveTo(toU(pts[0][0]), toV(pts[0][1]));
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.quadraticCurveTo(toU(pts[i][0]), toV(pts[i][1]),
        toU((pts[i][0] + pts[i+1][0]) / 2), toV((pts[i][1] + pts[i+1][1]) / 2));
    }
    ctx.lineTo(toU(pts[pts.length-1][0]), toV(pts[pts.length-1][1]));
    ctx.stroke();

    // Light cool silver-grey crushed gravel base (matches Besser blocks & Corten steps!)
    ctx.strokeStyle = '#c8c6be';
    ctx.lineWidth = pxW;
    ctx.beginPath();
    ctx.moveTo(toU(pts[0][0]), toV(pts[0][1]));
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.quadraticCurveTo(toU(pts[i][0]), toV(pts[i][1]),
        toU((pts[i][0] + pts[i+1][0]) / 2), toV((pts[i][1] + pts[i+1][1]) / 2));
    }
    ctx.lineTo(toU(pts[pts.length-1][0]), toV(pts[pts.length-1][1]));
    ctx.stroke();
    ctx.restore();
  };

  // Natural hardy green Tasmanian lawn wrapping cleanly around the rear/south, SW side & lower eastern yard
  // (zero slab look — keeps mulch strictly to slim organic native beds along fences & deck!)
  {
    const pocketLawn = lawnOutline;
    ctx.save();
    tracePoly(ctx, lotInterior);
    ctx.clip();
    tracePoly(ctx, pocketLawn);
    ctx.clip();
    ctx.fillStyle = '#647b49';
    ctx.fillRect(0, 0, W, H);
    const lawnCols = ['#697e4e', '#607446', '#6c8152', '#5b7044', '#718555', '#657a49'];
    for (let i = 0; i < 65000; i++) {
      const px = toU(-11 + rng() * 43);
      const py = toV(-22 + rng() * 36);
      ctx.fillStyle = lawnCols[Math.floor(rng() * lawnCols.length)];
      ctx.fillRect(px, py, 1.5 + rng() * 3.0, 1.5 + rng() * 3.0);
    }
    ctx.restore();
  }

  // Crushed Tasmanian dolerite / silver-grey gravel apron around the house walls (clean drainage & termite clearance)
  ctx.save();
  tracePoly(ctx, lotInterior);
  ctx.clip();
  tracePoly(ctx, houseBed);
  ctx.clip();
  ctx.fillStyle = '#9e9b93';
  ctx.fillRect(0, 0, W, H);
  const doleriteCols = ['#8a877f', '#aba8a0', '#79766f', '#b8b5ad', '#939088'];
  for (let i = 0; i < 14000; i++) {
    ctx.fillStyle = doleriteCols[Math.floor(rng() * doleriteCols.length)];
    ctx.fillRect(toU(-1 + rng() * 24), toV(-16 + rng() * 20), 2 + rng() * 2, 2);
  }
  ctx.restore();

  // Organic curved corner planting drifts (South & SW corners) with weathered eucalyptus mulch
  for (const drift of cornerDrifts) {
    ctx.save();
    tracePoly(ctx, lotInterior);
    ctx.clip();
    tracePoly(ctx, drift);
    ctx.clip();
    ctx.fillStyle = '#493627';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = mulchCols[Math.floor(rng() * mulchCols.length)];
      ctx.fillRect(toU(-14 + rng() * 20), toV(-23 + rng() * 34), 2 + rng() * 3, 1.5 + rng() * 2);
    }
    ctx.restore();
  }

  // Restore the front's stone-and-native-plant character, with a curved edge
  // to the rear lawn instead of a uniform strip of grass against the fence.
  for (const bedPoly of [frontGarden, drivewayFenceStrip, skirtPlantStrip, entryWallMulch]) {
    ctx.save();
    tracePoly(ctx, lotInterior);
    ctx.clip();
    tracePoly(ctx, bedPoly);
    ctx.clip();
    ctx.fillStyle = '#49392a';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 16000; i++) {
      ctx.fillStyle = mulchCols[Math.floor(rng() * mulchCols.length)];
      ctx.fillRect(toU(6 + rng() * 26), toV(-17 + rng() * 32), 2 + rng() * 3, 1 + rng() * 2);
    }
    ctx.restore();
  }

  // Paint paths inside the same lot boundary as the lawn and planting beds.
  ctx.save();
  tracePoly(ctx, lotInterior);
  ctx.clip();
  drawGravelPath(gardenPath, 1.9);

  // Intimate, organic tucked-in firepit nook (small ~3.8m x 3.0m scalloped gravel pocket, zero helipad look!)
  {
    const nookPts = firepitOutline;
    if (nookPts.length) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(toU(nookPts[0][0]), toV(nookPts[0][1]));
    for (let i = 0; i < nookPts.length; i++) {
      const curr = nookPts[i];
      const next = nookPts[(i + 1) % nookPts.length];
      const mx = (curr[0] + next[0]) * 0.5;
      const my = (curr[1] + next[1]) * 0.5;
      ctx.quadraticCurveTo(toU(curr[0]), toV(curr[1]), toU(mx), toV(my));
    }
    ctx.closePath();
    ctx.fillStyle = '#c8c6be';
    ctx.fill();
    ctx.restore();
    }
  }

  ctx.restore(); // lot clip for gravel path and firepit

  // Gritty crushed-granite stone speckle across the light-grey gravel zones
  const gravelSpecks = ['#deddd7', '#b2b1aa', '#979690', '#e8e7e1', '#7f807b', '#c2c0b8'];
  ctx.save();
  const imgData = ctx.getImageData(0, 0, W, H);
  const d = imgData.data;
  for (let i = 0; i < 200000; i++) {
    const px = Math.floor(toU(-6 + rng() * 34));
    const py = Math.floor(toV(-17.5 + rng() * 29));
    if (px < 0 || px >= W || py < 0 || py >= H) continue;
    const idx = (py * W + px) * 4;
    // Detect cool light-grey gravel pixels (R > 175 && G > 175 && B > 165)
    if (d[idx] > 175 && d[idx + 1] > 175 && d[idx + 2] > 165) {
      const col = gravelSpecks[Math.floor(rng() * gravelSpecks.length)];
      ctx.fillStyle = col;
      ctx.fillRect(px, py, 1.5 + rng() * 2.5, 1.5 + rng() * 2.5);
    }
  }
  ctx.restore();

  // Fine bump map noise across the terrain
  for (let i = 0; i < 45000; i++) {
    const bv = 65 + Math.floor(rng() * 125);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(rng() * 1024, rng() * 1024, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);
  bumpMap.needsUpdate = true;

  return { map, bumpMap, bounds: { X0, XSpan, Z0, ZSpan } };
}

export function createTextures() {
  // 1. James Hardie Scyon Axon 133 (133mm vertical V-grooved fibre-cement, Dark Grey / Charcoal Monument)
  const fcCharcoalC = makeCanvas(512, 512);
  const fcCharcoalB = makeCanvas(512, 512);
  {
    const ctx = fcCharcoalC.getContext('2d');
    const bctx = fcCharcoalB.getContext('2d');
    const rng = seededRand(101);
    ctx.fillStyle = '#2b2e33';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#929292';
    bctx.fillRect(0, 0, 512, 512);
    // Subtle rolled-paint matte fibre-cement micro-texture
    for (let i = 0; i < 18000; i++) {
      const x = rng() * 512, y = rng() * 512;
      const v = 37 + Math.floor(rng() * 14);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = 132 + Math.floor(rng() * 24);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }
    // 9 vertical 133mm grooves per 1.2m sheet (512 / 9 ≈ 56.89px)
    const axonGrooves = 9;
    const step = 512 / axonGrooves;
    for (let g = 0; g < axonGrooves; g++) {
      const gx = Math.round(g * step);
      // Slight panel-to-panel tonal shift
      const shift = (rng() - 0.5) * 6;
      ctx.fillStyle = shift > 0 ? `rgba(255,255,255,${(shift / 255).toFixed(3)})` : `rgba(0,0,0,${(-shift / 255).toFixed(3)})`;
      ctx.fillRect(gx + 5, 0, Math.ceil(step) - 5, 512);
      // Crisp 10mm vertical V-groove shadow + bevel catch-light
      ctx.fillStyle = '#121417';
      ctx.fillRect(gx, 0, 4, 512);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(gx + 4, 0, 2, 512);
      bctx.fillStyle = '#121212';
      bctx.fillRect(gx, 0, 4, 512);
      bctx.fillStyle = '#c8c8c8';
      bctx.fillRect(gx + 4, 0, 2, 512);
    }
  }

  // 2. Weathertex Weathergroove Fusion Natural (varying vertical groove spacings + raw/oiled Australian hardwood grain)
  const wgTaupeC = makeCanvas(512, 512);
  const wgTaupeB = makeCanvas(512, 512);
  {
    const ctx = wgTaupeC.getContext('2d');
    const bctx = wgTaupeB.getContext('2d');
    const rng = seededRand(202);
    ctx.fillStyle = '#9c673b';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, 512, 512);
    // Fusion varying vertical groove positions across a 1.2m panel (75, 150, 75, 300, 150, 75, 225, 150mm)
    const fusionFracs = [0.0, 0.0625, 0.1875, 0.25, 0.50, 0.625, 0.6875, 0.875, 1.0];
    for (let p = 0; p < fusionFracs.length - 1; p++) {
      const x0 = Math.round(fusionFracs[p] * 512);
      const x1 = Math.round(fusionFracs[p + 1] * 512);
      const tone = (rng() - 0.5) * 26;
      const r = Math.min(255, Math.max(0, 156 + tone));
      const g = Math.min(255, Math.max(0, 103 + tone * 0.72));
      const b = Math.min(255, Math.max(0, 59 + tone * 0.52));
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(x0, 0, x1 - x0, 512);
    }
    // Authentic pressed-hardwood vertical woodgrain fibers (Weathertex Natural surface!)
    for (let i = 0; i < 4800; i++) {
      const x = rng() * 512, y = rng() * 512;
      const h = 16 + rng() * 58;
      const dark = rng() > 0.42;
      ctx.fillStyle = dark ? `rgba(68,38,16,${(0.14 + rng() * 0.22).toFixed(2)})` : `rgba(218,164,108,${(0.10 + rng() * 0.16).toFixed(2)})`;
      ctx.fillRect(x, y, 1.3 + rng() * 1.5, h);
      const bv = 108 + Math.floor(rng() * 72);
      bctx.fillStyle = `rgba(${bv},${bv},${bv},0.48)`;
      bctx.fillRect(x, y, 1.5, h);
    }
    // Crisp Fusion vertical shadow grooves
    for (let p = 0; p < fusionFracs.length - 1; p++) {
      const gx = Math.round(fusionFracs[p] * 512);
      ctx.fillStyle = '#331e0e';
      ctx.fillRect(gx, 0, 4, 512);
      ctx.fillStyle = 'rgba(255,232,200,0.14)';
      ctx.fillRect(gx + 4, 0, 2, 512);
      bctx.fillStyle = '#101010';
      bctx.fillRect(gx, 0, 4, 512);
      bctx.fillStyle = '#cecece';
      bctx.fillRect(gx + 4, 0, 2, 512);
    }
  }

  // 2b. James Hardie Scyon EasyLap (1200mm wide vertical shiplap fibre-cement panels — smooth mid-grey garage & dark charcoal SW)
  const fcMidGreyC = makeCanvas(512, 512);
  const fcMidGreyB = makeCanvas(512, 512);
  {
    const ctx = fcMidGreyC.getContext('2d');
    const bctx = fcMidGreyB.getContext('2d');
    const rng = seededRand(212);
    ctx.fillStyle = '#8b8f8c';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#888888';
    bctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) {
      const x = rng() * 512, y = rng() * 512;
      const d = Math.floor((rng() - 0.5) * 14);
      ctx.fillStyle = `rgb(${139 + d},${143 + d},${140 + d})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = 122 + Math.floor(rng() * 20);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }
    // Wide 1200mm shiplap vertical joint (2 panels per 2.4m repeat)
    for (const gx of [0, 256]) {
      ctx.fillStyle = 'rgba(42,45,48,0.52)';
      ctx.fillRect(gx, 0, 3, 512);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(gx + 3, 0, 2, 512);
      bctx.fillStyle = '#303030';
      bctx.fillRect(gx, 0, 3, 512);
    }
  }

  // 3. Corrugated Colorbond Custom Orb Monument roof (12 bold ribs per tile — visible cleanly even from drone height!)
  const roofC = makeCanvas(512, 512);
  const roofB = makeCanvas(512, 512);
  {
    const ctx = roofC.getContext('2d');
    const bctx = roofB.getContext('2d');
    for (let x = 0; x < 512; x++) {
      const wave = Math.sin((x / 512) * Math.PI * 2 * 12) * 0.5 + 0.5;
      const c = Math.floor(28 + wave * 54);
      ctx.fillStyle = `rgb(${c},${c + 4},${c + 9})`;
      ctx.fillRect(x, 0, 1, 512);
      const b = Math.floor(10 + wave * 235);
      bctx.fillStyle = `rgb(${b},${b},${b})`;
      bctx.fillRect(x, 0, 1, 512);
    }
  }

  // 4. Warm Spotted-Gum Timber
  const timberC = makeCanvas(512, 512);
  const timberB = makeCanvas(512, 512);
  {
    const ctx = timberC.getContext('2d');
    const bctx = timberB.getContext('2d');
    const rng = seededRand(303);
    const planks = 8;
    const ph = 512 / planks;
    for (let p = 0; p < planks; p++) {
      const tone = (rng() - 0.5) * 28;
      const r = Math.min(255, Math.max(0, 146 + tone));
      const g = Math.min(255, Math.max(0, 90 + tone * 0.7));
      const b = Math.min(255, Math.max(0, 48 + tone * 0.5));
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(0, p * ph, 512, ph);
      bctx.fillStyle = '#929292';
      bctx.fillRect(0, p * ph, 512, ph);
      for (let s = 0; s < 60; s++) {
        const y = p * ph + rng() * ph;
        const a = 0.08 + rng() * 0.14;
        ctx.fillStyle = rng() > 0.45 ? `rgba(52,26,10,${a})` : `rgba(210,150,90,${a * 0.7})`;
        ctx.fillRect(0, y, 512, 1 + rng() * 2.2);
        bctx.fillStyle = 'rgba(110,110,110,0.35)';
        bctx.fillRect(0, y, 512, 1.5);
      }
      ctx.fillStyle = '#201108';
      ctx.fillRect(0, p * ph, 512, 3);
      bctx.fillStyle = '#121212';
      bctx.fillRect(0, p * ph, 512, 3);
    }
  }

  // 5. High-contrast Exposed-Aggregate Concrete Driveway (crisp salt-and-pepper stone grain!)
  const aggC = makeCanvas(512, 512);
  const aggB = makeCanvas(512, 512);
  {
    const ctx = aggC.getContext('2d');
    const bctx = aggB.getContext('2d');
    const rng = seededRand(404);
    ctx.fillStyle = '#8a8984';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);
    const palette = ['#545658', '#b0aca2', '#6c6a64', '#424548', '#c2bdb2', '#7d7a72'];
    for (let i = 0; i < 28000; i++) {
      const x = rng() * 512, y = rng() * 512;
      const r = 1.0 + rng() * 2.4;
      ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      const bv = 45 + Math.floor(rng() * 170);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, r * 1.4, r * 1.4);
    }
  }

  // 6. Dark Basalt Drainage Gravel
  const basaltC = makeCanvas(256, 256);
  const basaltB = makeCanvas(256, 256);
  {
    const ctx = basaltC.getContext('2d');
    const bctx = basaltB.getContext('2d');
    const rng = seededRand(707);
    ctx.fillStyle = '#31363d';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#707070';
    bctx.fillRect(0, 0, 256, 256);
    const cols = ['#25292f', '#3f454e', '#4f5660', '#1d2026', '#383e46'];
    for (let i = 0; i < 9000; i++) {
      const x = rng() * 256, y = rng() * 256;
      const r = 1.4 + rng() * 2.6;
      ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
      ctx.fillRect(x, y, r, r * 0.85);
      const bv = 35 + Math.floor(rng() * 185);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, r, r * 0.85);
    }
  }

  // 6b. Light Cool Silver-Grey Crushed Dolerite / Quartz Gravel (harmonizes with Besser blocks & Corten steel)
  const granC = makeCanvas(256, 256);
  const granB = makeCanvas(256, 256);
  {
    const ctx = granC.getContext('2d');
    const bctx = granB.getContext('2d');
    const rng = seededRand(717);
    ctx.fillStyle = '#c9c8c2';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#787878';
    bctx.fillRect(0, 0, 256, 256);
    const cols = ['#dcdbd5', '#b5b4ad', '#9a9a94', '#e5e4de', '#c1c0b9', '#7f817e'];
    for (let i = 0; i < 12000; i++) {
      const x = rng() * 256, y = rng() * 256;
      const r = 1.2 + rng() * 2.4;
      ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
      ctx.fillRect(x, y, r, r * 0.9);
      const bv = 35 + Math.floor(rng() * 190);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, r, r * 0.9);
    }
  }

  // 7. Weathered Corten Steel
  const cortenC = makeCanvas(256, 256);
  const cortenB = makeCanvas(256, 256);
  {
    const ctx = cortenC.getContext('2d');
    const bctx = cortenB.getContext('2d');
    const rng = seededRand(808);
    ctx.fillStyle = '#7e3a1e';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);
    const rust = ['#964825', '#6b2f16', '#582512', '#aa572d', '#492010'];
    for (let i = 0; i < 7000; i++) {
      const x = rng() * 256, y = rng() * 256;
      const s = 1 + rng() * 4;
      ctx.fillStyle = rust[Math.floor(rng() * rust.length)];
      ctx.globalAlpha = 0.48;
      ctx.fillRect(x, y, s, s * 1.4);
      const bv = 85 + Math.floor(rng() * 85);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1.0;
  }

  // 8. Architectural brushed concrete (with expansion joint lines for footpath/steps)
  const concC = makeCanvas(256, 256);
  const concB = makeCanvas(256, 256);
  {
    const ctx = concC.getContext('2d');
    const bctx = concB.getContext('2d');
    const rng = seededRand(909);
    ctx.fillStyle = '#bdb8ae';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 10000; i++) {
      const x = rng() * 256, y = rng() * 256;
      const d = Math.floor((rng() - 0.5) * 24);
      ctx.fillStyle = `rgb(${189 + d},${184 + d},${174 + d})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = 110 + Math.floor(rng() * 34);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 1);
    }
    // Crisp concrete expansion joint line
    ctx.fillStyle = 'rgba(60,58,54,0.45)';
    ctx.fillRect(0, 0, 256, 2);
  }

  // 8b. Light Grey Besser Block Masonry (running-bond stretcher course for under-house subfloor plinth)
  const besserC = makeCanvas(512, 512);
  const besserB = makeCanvas(512, 512);
  {
    const ctx = besserC.getContext('2d');
    const bctx = besserB.getContext('2d');
    const rng = seededRand(919);
    // Recessed mortar joint base
    ctx.fillStyle = '#9a968e';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#242424';
    bctx.fillRect(0, 0, 512, 512);

    const rows = 4;
    const cols = 2;
    const rowH = 512 / rows; // 128px per course (~200mm)
    const colW = 512 / cols; // 256px per block (~400mm)
    const mortar = 6;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (colW / 2);
      for (let c = -1; c <= cols; c++) {
        const bx = c * colW + offset + mortar / 2;
        const by = r * rowH + mortar / 2;
        const bw = colW - mortar;
        const bh = rowH - mortar;
        const shade = Math.floor((rng() - 0.5) * 14);
        ctx.fillStyle = `rgb(${205 + shade},${201 + shade},${193 + shade})`;
        ctx.fillRect(bx, by, bw, bh);
        bctx.fillStyle = '#c4c4c4';
        bctx.fillRect(bx, by, bw, bh);
      }
    }
    // Porous concrete masonry surface grain
    for (let i = 0; i < 18000; i++) {
      const x = rng() * 512, y = rng() * 512;
      const d = Math.floor((rng() - 0.5) * 26);
      ctx.fillStyle = `rgba(${190 + d},${186 + d},${178 + d},0.45)`;
      ctx.fillRect(x, y, 2, 2);
      const bv = 135 + Math.floor(rng() * 55);
      bctx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
      bctx.fillRect(x, y, 2, 2);
    }
  }

  // 9. Tasmanian Dolerite Rock
  const rockC = makeCanvas(256, 256);
  const rockB = makeCanvas(256, 256);
  {
    const ctx = rockC.getContext('2d');
    const bctx = rockB.getContext('2d');
    const rng = seededRand(1111);
    ctx.fillStyle = '#6f6960';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);
    const cols = ['#58534c', '#887f72', '#7a6f5e', '#4b4741', '#958d7c', '#646858'];
    for (let i = 0; i < 7000; i++) {
      const x = rng() * 256, y = rng() * 256;
      const s = 2 + rng() * 6;
      ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x, y, s, s);
      const bv = 40 + Math.floor(rng() * 175);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1.0;
  }

  // 9b. Warm Tasmanian Sandstone Crazy-Paving Flagstone (polygonal warm buff/honey/grey slabs + sandy joints)
  const sandC = makeCanvas(512, 512);
  const sandB = makeCanvas(512, 512);
  {
    const ctx = sandC.getContext('2d');
    const bctx = sandB.getContext('2d');
    const rng = seededRand(1414);
    const cellN = 5;
    const pts = [];
    const stoneCols = [
      [204, 186, 158], [190, 165, 132], [176, 166, 150],
      [212, 196, 170], [184, 154, 126], [196, 178, 152],
      [168, 158, 144], [202, 174, 140],
    ];
    for (let gy = 0; gy < cellN; gy++) {
      for (let gx = 0; gx < cellN; gx++) {
        pts.push({
          x: (gx + 0.18 + rng() * 0.64) / cellN,
          y: (gy + 0.18 + rng() * 0.64) / cellN,
          col: stoneCols[Math.floor(rng() * stoneCols.length)],
        });
      }
    }
    const imgC = ctx.createImageData(512, 512);
    const imgB = bctx.createImageData(512, 512);
    const dC = imgC.data, dB = imgB.data;
    for (let py = 0; py < 512; py++) {
      const ny = py / 512;
      for (let px = 0; px < 512; px++) {
        const nx = px / 512;
        let d1 = 9, d2 = 9, best = pts[0];
        for (let i = 0; i < pts.length; i++) {
          let dx = Math.abs(nx - pts[i].x); if (dx > 0.5) dx = 1 - dx;
          let dy = Math.abs(ny - pts[i].y); if (dy > 0.5) dy = 1 - dy;
          const d = Math.hypot(dx, dy);
          if (d < d1) { d2 = d1; d1 = d; best = pts[i]; }
          else if (d < d2) { d2 = d; }
        }
        const edge = d2 - d1;
        const idx = (py * 512 + px) * 4;
        const grain = ((Math.sin(px * 0.23 + py * 0.17) * Math.cos(px * 0.11 - py * 0.29)) * 9) + (rng() - 0.5) * 14;
        if (edge < 0.015) {
          // Recessed sandy mortar / gravel joint between crazy-paved flagstones
          const jv = 96 + (rng() - 0.5) * 20;
          dC[idx] = jv; dC[idx + 1] = jv - 5; dC[idx + 2] = jv - 14; dC[idx + 3] = 255;
          dB[idx] = 36; dB[idx + 1] = 36; dB[idx + 2] = 36; dB[idx + 3] = 255;
        } else {
          const bevel = Math.min(1, (edge - 0.015) / 0.018);
          dC[idx] = Math.min(255, Math.max(0, best.col[0] + grain));
          dC[idx + 1] = Math.min(255, Math.max(0, best.col[1] + grain * 0.92));
          dC[idx + 2] = Math.min(255, Math.max(0, best.col[2] + grain * 0.85));
          dC[idx + 3] = 255;
          const bv = Math.min(255, Math.max(40, 125 + bevel * 78 + grain * 1.4));
          dB[idx] = bv; dB[idx + 1] = bv; dB[idx + 2] = bv; dB[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(imgC, 0, 0);
    bctx.putImageData(imgB, 0, 0);
  }

  return {
    fcCharcoal: { map: toTexture(fcCharcoalC, 4, 2, true), bumpMap: toTexture(fcCharcoalB, 4, 2, false) },
    fcMidGrey: { map: toTexture(fcMidGreyC, 2, 1, true), bumpMap: toTexture(fcMidGreyB, 2, 1, false) },
    wgTaupe: { map: toTexture(wgTaupeC, 5, 2, true), bumpMap: toTexture(wgTaupeB, 5, 2, false) },
    // Repeat (1,1) so roof UV scaling stays crisp & visible even from aerial distance!
    roof: { map: toTexture(roofC, 1, 1, true), bumpMap: toTexture(roofB, 1, 1, false) },
    timber: { map: toTexture(timberC, 3, 3, true), bumpMap: toTexture(timberB, 3, 3, false) },
    timberVertical: { map: toTexture(timberC, 1, 2, true), bumpMap: toTexture(timberB, 1, 2, false) },
    aggregate: { map: toTexture(aggC, 4, 9, true), bumpMap: toTexture(aggB, 4, 9, false) },
    basalt: { map: toTexture(basaltC, 6, 2, true), bumpMap: toTexture(basaltB, 6, 2, false) },
    crushedGranite: { map: toTexture(granC, 2, 2, true), bumpMap: toTexture(granB, 2, 2, false) },
    sandstoneFlagstone: { map: toTexture(sandC, 1.35, 1.35, true), bumpMap: toTexture(sandB, 1.35, 1.35, false) },
    corten: { map: toTexture(cortenC, 8, 1, true), bumpMap: toTexture(cortenB, 8, 1, false) },
    concrete: { map: toTexture(concC, 2, 2, true), bumpMap: toTexture(concB, 2, 2, false) },
    besserBlock: { map: toTexture(besserC, 1, 1, true), bumpMap: toTexture(besserB, 1, 1, false) },
    rock: { map: toTexture(rockC, 2, 2, true), bumpMap: toTexture(rockB, 2, 2, false) },
    eucSprig: createLeafClusterTexture(2001, ['#7a8f77', '#8da088', '#687d66', '#9bb095', '#5a6e58']),
    silverShrubSprig: createLeafClusterTexture(2002, ['#97a89a', '#a8b7aa', '#849687', '#b4c2b5', '#748577']),
    sageShrubSprig: createLeafClusterTexture(2003, ['#556b4d', '#677e5d', '#475c40', '#768c6a', '#3d5137']),
    darkShrubSprig: createLeafClusterTexture(2004, ['#3a5138', '#486245', '#2e432d', '#547050']),
    goldFlowerSprig: createLeafClusterTexture(2006, ['#536c41', '#455e36', '#e4b732', '#f0cb52', '#d39f24']),
    purpleFlowerSprig: createLeafClusterTexture(2007, ['#4a6342', '#5b7250', '#8d6eb0', '#a487c7', '#765899']),
    orangeFlowerSprig: createLeafClusterTexture(2008, ['#3d5c35', '#4b6c3f', '#d95c26', '#eb7438', '#c24719']),
    featheryGrass: createFeatheryGrassTexture(2005),
    terrainSplat: createTerrainSplatTextures(),
  };
}
