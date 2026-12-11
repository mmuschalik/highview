import * as THREE from 'three';
import { terrainHeight, subfloorGroundY, mainRoofY } from './terrain.js';

/**
 * Builds the complete R26397 (ENG) (REV 01) Structural Subfloor, Footings, Retaining Walls,
 * Floor Framing, and Deck Steelwork for 6 Highview Court, Riverside (RES Engineering Co).
 *
 * Drawings implemented:
 *  - R26397-02: Footings & Slab Plan (EB1/TB1 garage slab, RW1/RW2/RW3, SF1/SF2, piers, C.I.P.)
 *  - R26397-03/04: Concrete Details (RW1/RW2/RW3 core-filled 20.48 blocks, AG drain + bluestone, SF1/SF2)
 *  - R26397-06: Engaged Pier (240x240 / 350x350) & Isolated Pier (230x230 / 350x350)
 *  - R26397-09: Deck & Floor Framing (2/190x45 LVL14 bearers, 190x45 LVL14 @ 450 joists, DJ, 90x45 setdowns, 200 PFC)
 *  - R26397-10/12: Steel & Timber Marking / Steel Details (c1 89x3.5 SHS, C.I.P. 150x150x12, b1, b4)
 */
export function buildSubfloor(textures) {
  const root = new THREE.Group();
  root.name = 'Engineering_Subfloor_R26397';

  const structureGroup = new THREE.Group();
  structureGroup.name = 'Structural_Elements';
  root.add(structureGroup);

  const skirtGroup = new THREE.Group();
  skirtGroup.name = 'Perimeter_Masonry_Skirt';
  root.add(skirtGroup);

  const labelsGroup = new THREE.Group();
  labelsGroup.name = 'Engineering_Labels';
  labelsGroup.visible = false;
  root.add(labelsGroup);

  const drainageGroup = new THREE.Group();
  drainageGroup.name = 'Site_Drainage_And_Services_Rev04';
  drainageGroup.visible = true;
  root.add(drainageGroup);

  // =========================================================
  // MATERIALS
  // =========================================================
  const matConcrete = new THREE.MeshStandardMaterial({
    map: textures.concrete.map,
    bumpMap: textures.concrete.bumpMap,
    bumpScale: 0.02,
    color: 0xbcb7ae,
    roughness: 0.88,
  });

  // Austral Bricks — Graphite (rich deep charcoal-graphite fired clay brick with raked joints)
  const matBesser = new THREE.MeshStandardMaterial({
    map: textures.besserBlock.map,
    bumpMap: textures.besserBlock.bumpMap,
    bumpScale: 0.036,
    color: 0x3b3e43,
    roughness: 0.85,
  });

  const matBlockDark = new THREE.MeshStandardMaterial({
    map: textures.besserBlock.map,
    bumpMap: textures.besserBlock.bumpMap,
    bumpScale: 0.035,
    color: 0x52565d,
    roughness: 0.90,
  });

  // 230x230 / 350x350 Austral Bricks Graphite structural masonry piers
  const matPierBrick = new THREE.MeshStandardMaterial({
    map: textures.besserBlock.map,
    bumpMap: textures.besserBlock.bumpMap,
    bumpScale: 0.032,
    color: 0x4b4f56,
    roughness: 0.86,
  });

  // LVL14 structural timber (warm golden-amber laminated veneer lumber)
  const matLVL = new THREE.MeshStandardMaterial({
    map: textures.timber.map,
    bumpMap: textures.timber.bumpMap,
    bumpScale: 0.015,
    color: 0xd9a86c,
    roughness: 0.68,
  });

  // F7 Treated Pine (slightly greenish-warm structural pine for ledgers & deck joists)
  const matTreatedPine = new THREE.MeshStandardMaterial({
    map: textures.timber.map,
    bumpMap: textures.timber.bumpMap,
    bumpScale: 0.018,
    color: 0xb7ab7a,
    roughness: 0.72,
  });

  // Hot-dip galvanized structural steel (200 PFC, 89x3.5 SHS c1, C.I.P., cleats, ant-caps)
  const matGalvSteel = new THREE.MeshStandardMaterial({
    color: 0x9aa4ad,
    roughness: 0.34,
    metalness: 0.78,
  });

  // Dark Monument powder-coated upper veranda steel post finish
  const matDarkSteel = new THREE.MeshStandardMaterial({
    color: 0x262a30,
    roughness: 0.42,
    metalness: 0.68,
  });

  // 100mm AG Drain slotted pipe (black corrugated HDPE) & PVC waste pipes
  const matAgDrain = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.75,
    metalness: 0.08,
  });

  const matPVC = new THREE.MeshStandardMaterial({
    color: 0xd8dce0,
    roughness: 0.42,
    metalness: 0.04,
  });

  // Clean 20mm Bluestone drainage aggregate backfill
  const matBluestone = new THREE.MeshStandardMaterial({
    map: textures.basalt.map,
    bumpMap: textures.basalt.bumpMap,
    bumpScale: 0.05,
    color: 0x626972,
    roughness: 0.94,
  });

  // Excavated subfloor graded clay / compacted earth bed
  const matSubfloorEarth = new THREE.MeshStandardMaterial({
    map: textures.crushedGranite.map,
    bumpMap: textures.crushedGranite.bumpMap,
    bumpScale: 0.045,
    color: 0x8f7357,
    roughness: 0.96,
  });

  const matVentGrille = new THREE.MeshStandardMaterial({
    color: 0x2c3036,
    roughness: 0.55,
    metalness: 0.55,
  });

  // Helper: world-UV mapped Besser/masonry box
  function addMasonryBox(parent, w, h, d, x, y, z, mat = matBesser, tile = 0.80) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const nx = Math.abs(norm.getX(i)), ny = Math.abs(norm.getY(i));
      if (nx > 0.5) uv.setXY(i, (pz + d / 2) / tile, (py + h / 2) / tile);
      else if (ny > 0.5) uv.setXY(i, (px + w / 2) / tile, (pz + d / 2) / tile);
      else uv.setXY(i, (px + w / 2) / tile, (py + h / 2) / tile);
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addBox(parent, w, h, d, x, y, z, mat, cast = true, receive = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  }

  // Helper: create a crisp 3D canvas sprite label for engineering callouts
  function addEngLabel(text, x, y, z, accent = '#e89b52') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(16, 20, 26, 0.88)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    const r = 18;
    ctx.beginPath();
    ctx.roundRect(6, 6, 500, 100, r);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 58);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    const spr = new THREE.Sprite(mat);
    spr.position.set(x, y, z);
    spr.scale.set(1.55, 0.34, 1);
    spr.renderOrder = 20;
    labelsGroup.add(spr);
    return spr;
  }

  // =========================================================
  // 1. EXCAVATED SUBFLOOR GRADED EARTH BED (CLEAN CLAY/GRAVEL PAD)
  // =========================================================
  {
    const buildPad = (x0, x1, z0, z1) => {
      const segX = Math.max(4, Math.round((x1 - x0) * 2));
      const segZ = Math.max(4, Math.round((z1 - z0) * 2));
      const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, segX, segZ);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const wx = pos.getX(i) + (x0 + x1) / 2;
        const wz = pos.getZ(i) + (z0 + z1) / 2;
        pos.setXYZ(i, wx, subfloorGroundY(wx, wz) + 0.01, wz);
        uv.setXY(i, wx * 0.45, wz * 0.45);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, matSubfloorEarth);
      mesh.receiveShadow = true;
      structureGroup.add(mesh);
    };
    buildPad(0.10, 13.22, -7.95, -0.10);
    buildPad(13.22, 19.90, -6.62, -0.10);
  }

  // =========================================================
  // 2. GARAGE SLAB ON GRADE (100mm) + EB1 (350x550) + TB1 (350x550)
  //    & GARAGE DOOR STEELWORK (C.I.P., c1 89x3.5 SHS, b1 180 PFC)
  // =========================================================
  {
    const garTop = 0.56;
    const slabH = 0.10;
    // 100mm Garage concrete slab
    addBox(structureGroup, 6.46, slabH, 6.08, 3.23, garTop - slabH / 2, -11.09, matConcrete);

    // EB1 Perimeter Edge Beams (350 wide x 550 deep)
    const ebH = 0.55;
    const ebW = 0.35;
    addBox(structureGroup, 6.46, ebH, ebW, 3.23, garTop - ebH / 2, -14.13 + ebW / 2, matConcrete); // NW
    addBox(structureGroup, ebW, ebH, 6.08, ebW / 2, garTop - ebH / 2, -11.09, matConcrete);        // SW
    addBox(structureGroup, ebW, ebH, 6.08, 6.46 - ebW / 2, garTop - ebH / 2, -11.09, matConcrete); // NE

    // TB1 Internal Thickening Beams (350 wide x 550 deep)
    addBox(structureGroup, 6.10, ebH, ebW, 3.23, garTop - ebH / 2, -11.05, matConcrete); // E-W
    addBox(structureGroup, ebW, ebH, 5.75, 3.24, garTop - ebH / 2, -11.09, matConcrete); // N-S

    // Garage exterior Besser plinth skirt below EB1 down to ground
    addMasonryBox(skirtGroup, 6.46, 1.35, 0.24, 3.23, garTop - 0.55 - 0.675, -14.01, matBesser);
    addMasonryBox(skirtGroup, 0.24, 1.35, 6.08, 0.12, garTop - 0.55 - 0.675, -11.09, matBesser);
    addMasonryBox(skirtGroup, 0.24, 1.35, 6.08, 6.34, garTop - 0.55 - 0.675, -11.09, matBesser);

    // Garage door C.I.P. base plates + c1 (89x3.5 SHS) steel posts + b1 (180 PFC) lintel
    for (const gz of [-13.48, -8.28]) {
      addBox(structureGroup, 0.15, 0.012, 0.15, 6.36, garTop + 0.006, gz, matGalvSteel);
      addBox(structureGroup, 0.089, 2.18, 0.089, 6.36, garTop + 1.09, gz, matGalvSteel);
    }
    addBox(structureGroup, 0.09, 0.18, 5.30, 6.36, garTop + 2.24, -10.88, matGalvSteel);
    addEngLabel('GARAGE SLAB 100mm · EB1/TB1 350×550', 3.24, 0.72, -11.09, '#79b8ff');
  }

  // =========================================================
  // 3. CONCRETE STRIP FOOTINGS: SF1 (Perimeter) & SF2 (Internal & Deck)
  //    350mm wide x 500mm deep per R26397-02/03/04
  // =========================================================
  function addSlopedFooting(x0, z0, x1, z1, width = 0.35, depth = 0.50, useExteriorTerrain = false) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const segs = Math.max(1, Math.ceil(len / 1.8));
    const ang = Math.atan2(-dz, dx);
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const tm = (t0 + t1) * 0.5;
      const segLen = len / segs + 0.02;
      const mx = x0 + dx * tm;
      const mz = z0 + dz * tm;
      const gy = useExteriorTerrain ? terrainHeight(mx, mz) : subfloorGroundY(mx, mz);
      const topY = gy + 0.05; // Top of strip footing sits just proud of excavated subfloor ground
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(segLen, depth, width), matConcrete);
      mesh.position.set(mx, topY - depth / 2, mz);
      mesh.rotation.y = ang;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      structureGroup.add(mesh);
    }
  }

  // SF1 Perimeter Strip Footings (SW, SE, NE)
  addSlopedFooting(0.18, -8.00, 0.18, -0.05, 0.35, 0.50);    // SW
  addSlopedFooting(0.05, -0.18, 19.95, -0.18, 0.35, 0.50);   // SE
  addSlopedFooting(19.82, -6.68, 19.82, -0.05, 0.35, 0.50);  // NE

  // SF2 Internal Longitudinal Strip Footings (under the two internal pier/bearer lines)
  const BEARER_Z1 = -5.10;
  const BEARER_Z2 = -2.55;
  addSlopedFooting(0.20, BEARER_Z1, 19.80, BEARER_Z1, 0.35, 0.50);
  addSlopedFooting(0.20, BEARER_Z2, 19.80, BEARER_Z2, 0.35, 0.50);

  // SF2 Internal Transverse Strip Footings (x = 6.40 and x = 13.15 per R26397-02)
  addSlopedFooting(6.40, -7.60, 6.40, -0.18, 0.35, 0.50);
  addSlopedFooting(13.15, -6.68, 13.15, -0.18, 0.35, 0.50);

  // SF2 Deck Strip Footings (Original Plan: West x=13.25, Outer SE z=2.16, East x=19.86 — tied cleanly into SF1 at z=-0.18!)
  addSlopedFooting(13.25, -0.18, 13.25, 2.24, 0.35, 0.50, true);
  addSlopedFooting(13.15, 2.16, 19.95, 2.16, 0.35, 0.50, true);
  addSlopedFooting(19.86, -0.18, 19.86, 2.24, 0.35, 0.50, true);

  addEngLabel('SF2 STRIP FOOTING 350×500', 9.8, subfloorGroundY(9.8, BEARER_Z2) + 0.24, BEARER_Z2, '#a3d9a5');
  addEngLabel('SF1 PERIMETER FOOTING 350×500', 18.2, subfloorGroundY(18.2, -0.25) + 0.24, -0.25, '#a3d9a5');

  // =========================================================
  // 4. RETAINING WALLS (RW1, RW2, RW3) — 20.48 CORE-FILLED BLOCKWORK
  //    + CONCRETE FOOTING + 100mm AG DRAIN + 20mm BLUESTONE
  // =========================================================
  function addRetainingWall(x0, z0, x1, z1, topY, footW, footD, labelText) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const ang = Math.atan2(-dz, dx);
    const gY = subfloorGroundY(mx, mz);
    const wallH = Math.max(0.55, topY - gY);

    // 20.48 Core-Filled Concrete Block Retaining Wall (200mm thick)
    const wall = addMasonryBox(structureGroup, len, wallH, 0.20, mx, gY + wallH / 2, mz, matBlockDark, 0.80);
    wall.rotation.y = ang;

    // Retaining wall concrete footing base
    const foot = new THREE.Mesh(new THREE.BoxGeometry(len + 0.12, footD, footW), matConcrete);
    foot.position.set(mx, gY - footD / 2 + 0.06, mz + (footW > 0.5 ? 0.18 : 0));
    foot.rotation.y = ang;
    foot.receiveShadow = true;
    structureGroup.add(foot);

    // 100mm AG Drain slotted pipe + 20mm bluestone drainage strip along subfloor toe
    const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 12), matAgDrain);
    drain.rotation.z = Math.PI / 2;
    drain.rotation.y = ang;
    drain.position.set(mx, gY + 0.07, mz + 0.19);
    structureGroup.add(drain);

    const gravel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.24), matBluestone);
    gravel.position.set(mx, gY + 0.06, mz + 0.22);
    gravel.rotation.y = ang;
    gravel.receiveShadow = true;
    structureGroup.add(gravel);

    if (labelText) {
      addEngLabel(labelText, mx, gY + wallH * 0.55, mz + 0.28, '#f0a45d');
    }
  }

  // RW1 & RW2: ONE CONTINUOUS STRAIGHT LINE centered under the z = -8.04 wall (RW1 top = +0.46 underside of garage slab, strictly hidden inside wall!)
  addRetainingWall(0.05, -8.05, 6.48, -8.05, 0.45, 1.15, 0.30, 'RW1 · 20.48 BLOCKS + 100Ø AG DRAIN');
  addRetainingWall(6.48, -8.05, 13.21, -8.05, 0.00, 0.90, 0.30, 'RW2 · 20.48 BLOCKS (MAX 1.0m)');
  // RW3: Entry step & Living NW wall (z = -6.68, x = 15.80..19.95 + 151° splay + 2083mm Entry wall @ z = -6.38)
  addRetainingWall(13.21, -8.05, 13.21, -6.38, 0.00, 0.35, 0.60, null);
  addRetainingWall(13.21, -6.38, 15.26, -6.38, 0.02, 0.35, 0.60, null);
  addRetainingWall(15.26, -6.38, 15.80, -6.68, 0.02, 0.35, 0.60, null);
  addRetainingWall(15.80, -6.68, 19.95, -6.68, 0.02, 0.35, 0.60, 'RW3 · 20.48 BLOCKS (3 HIGH MAX)');

  // =========================================================
  // 5. PERIMETER SUBFLOOR MASONRY WALLS (SKIRT) + ENGAGED PIERS
  //    @ MAX 1800 CRS + SUBFLOOR ACCESS OPENING UNDER DECK
  // =========================================================
  const BEARER_BOT = -0.40;
  const BEARER_TOP = -0.21;
  const JOIST_TOP = -0.02;

  function addSkirtWallSegment(x0, z0, x1, z1, hasVents = true) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const ang = Math.atan2(-dz, dx);
    const gMin = Math.min(subfloorGroundY(x0, z0), subfloorGroundY(x1, z1), terrainHeight(mx, mz)) - 0.30;
    const topY = 0.00;
    const h = topY - gMin;
    // Per R26397-02: 110mm brick <= 1200mm high, double brick (230mm) where > 1200mm high
    const wallThick = (-subfloorGroundY(mx, mz) > 1.20) ? 0.23 : 0.15;

    const wall = addMasonryBox(skirtGroup, len, h, wallThick, mx, gMin + h / 2, mz, matBesser, 0.46);
    wall.rotation.y = ang;

    // Subfloor ventilation grilles along exterior masonry skirt: 240x86mm @ 1000mm crs per PD26221-08/09 Rev04!
    if (hasVents && len >= 1.2) {
      const ventCount = Math.max(1, Math.floor(len / 1.0));
      for (let i = 1; i <= ventCount; i++) {
        const t = i / (ventCount + 1);
        const vx = x0 + dx * t;
        const vz = z0 + dz * t;
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.086, wallThick + 0.02), matVentGrille);
        vent.position.set(vx, -0.26, vz);
        vent.rotation.y = ang;
        skirtGroup.add(vent);
      }
    }
  }

  // SW Perimeter Skirt Wall (x = 0.11, z = -8.04..0.0)
  addSkirtWallSegment(0.11, -8.04, 0.11, -0.02, true);
  // NE Perimeter Skirt Wall (x = 19.89, z = -6.68..0.0)
  addSkirtWallSegment(19.89, -6.68, 19.89, -0.02, true);
  // SE Rear Perimeter Skirt Wall (z = -0.11) — split around Subfloor Access Doorway under Deck (x = 14.20..15.60)!
  addSkirtWallSegment(0.02, -0.11, 14.20, -0.11, true);
  addSkirtWallSegment(15.60, -0.11, 19.98, -0.11, false);
  // Lintel header above subfloor access opening (y = -0.40..0.00)
  addMasonryBox(skirtGroup, 1.40, 0.40, 0.23, 14.90, -0.20, -0.11, matBesser, 0.80);
  // Crisp steel/dark-timber jamb frame around the subfloor access doorway
  {
    const gDoor = subfloorGroundY(14.90, -0.11);
    const dH = BEARER_BOT - gDoor;
    addBox(structureGroup, 0.06, dH, 0.26, 14.23, gDoor + dH / 2, -0.11, matDarkSteel);
    addBox(structureGroup, 0.06, dH, 0.26, 15.57, gDoor + dH / 2, -0.11, matDarkSteel);
    addBox(structureGroup, 1.40, 0.06, 0.26, 14.90, BEARER_BOT - 0.03, -0.11, matDarkSteel);
    addEngLabel('SUBFLOOR ACCESS OPENING', 14.90, BEARER_BOT - 0.18, 0.12, '#ffd166');
  }

  // Engaged Masonry Piers along SW, SE, NE perimeter walls @ max 1800 crs (R26397-02/04/06)
  // Every engaged pier directly supports either the SE E-W bearer or the SW/NE N-S perimeter bearer!
  function addEngagedPier(x, z, strapAxis = 'z') {
    const gY = subfloorGroundY(x, z) + 0.04;
    const pierH = BEARER_BOT - gY;
    if (pierH <= 0.05) return;
    // 240x240 for 0-1800mm, 350x350 for 1800-2400mm
    const sz = pierH > 1.80 ? 0.35 : 0.24;
    addMasonryBox(structureGroup, sz, pierH, sz, x, gY + pierH / 2, z, matPierBrick, 0.50);
    // Galvanized ant-cap plate flush under bearer (y = BEARER_BOT)
    addBox(structureGroup, sz + 0.04, 0.012, sz + 0.04, x, BEARER_BOT - 0.006, z, matGalvSteel, false, true);
    // 50x4 mild steel tie-down strap to bearer (R26397-16)
    if (strapAxis === 'z') {
      addBox(structureGroup, 0.05, 0.24, 0.008, x, BEARER_BOT + 0.04, z + 0.052, matGalvSteel, false, false);
      addBox(structureGroup, 0.05, 0.24, 0.008, x, BEARER_BOT + 0.04, z - 0.052, matGalvSteel, false, false);
    } else {
      addBox(structureGroup, 0.008, 0.24, 0.05, x + 0.052, BEARER_BOT + 0.04, z, matGalvSteel, false, false);
      addBox(structureGroup, 0.008, 0.24, 0.05, x - 0.052, BEARER_BOT + 0.04, z, matGalvSteel, false, false);
    }
  }

  // SE engaged piers centered directly under the SE bearer (z = -0.24) @ <= 1800 crs,
  // with piers flanking the subfloor access doorway (x = 14.05 and x = 15.75)
  const sePierXs = [
    0.28, 2.02, 3.76, 5.50, 7.24, 8.98, 10.72, 12.40, 14.05,
    15.75, 17.74, 19.72,
  ];
  for (const x of sePierXs) {
    addEngagedPier(x, -0.24, 'z');
  }

  // SW engaged piers along x = 0.28 (aligned with E-W bearers at -5.10, -2.55 + intermediates <= 1800 crs)
  // supporting the SW perimeter bearer & ends of E-W bearers per Section D (R26397-04)
  for (const z of [-6.75, BEARER_Z1, -3.82, BEARER_Z2, -1.40]) {
    addEngagedPier(0.28, z, 'x');
  }

  // NE engaged piers along x = 19.72 (aligned with E-W bearers at -5.10, -2.55 + intermediates <= 1800 crs)
  // supporting the NE perimeter bearer & ends of E-W bearers
  for (const z of [BEARER_Z1, -3.82, BEARER_Z2, -1.40]) {
    addEngagedPier(19.72, z, 'x');
  }

  // =========================================================
  // 6. ISOLATED MASONRY PIERS ON SF2 STRIP FOOTINGS
  //    230x230 (0-1500mm) / 350x350 (1500-2400mm) + ANT-CAP + TIE-DOWN
  // =========================================================
  const PIER_XS = [2.15, 4.30, 6.40, 8.65, 10.90, 13.15, 15.45, 17.75];
  for (const pz of [BEARER_Z1, BEARER_Z2]) {
    for (const px of PIER_XS) {
      const gY = subfloorGroundY(px, pz) + 0.05;
      const pierH = BEARER_BOT - gY;
      // R26397-02: 230x230 up to 1500mm height, 350x350 where > 1500mm
      const totalSubfloorH = -gY;
      const sz = totalSubfloorH > 1.48 ? 0.35 : 0.23;

      addMasonryBox(structureGroup, sz, pierH, sz, px, gY + pierH / 2, pz, matPierBrick, 0.46);
      // Galvanized ant-cap
      addBox(structureGroup, sz + 0.05, 0.012, sz + 0.05, px, BEARER_BOT - 0.006, pz, matGalvSteel, false, true);
      // 50x4 mild steel tie-down strap & M10 bolt (R26397-16 Tie Down Notes)
      addBox(structureGroup, 0.05, 0.26, 0.008, px, BEARER_BOT + 0.05, pz + 0.052, matGalvSteel, false, false);
      addBox(structureGroup, 0.05, 0.26, 0.008, px, BEARER_BOT + 0.05, pz - 0.052, matGalvSteel, false, false);
    }
  }
  addEngLabel('230×230 MASONRY PIER', 6.40, subfloorGroundY(6.40, BEARER_Z2) + 0.55, BEARER_Z2, '#e6b89c');
  addEngLabel('350×350 MASONRY PIER (>1.5m)', 17.75, subfloorGroundY(17.75, BEARER_Z2) + 0.65, BEARER_Z2, '#e6b89c');

  // =========================================================
  // 7. FLOOR FRAMING — R26397-09 DECK & FLOOR FRAMING PLAN
  //    - Floor Bearers: 2/190x45 LVL14 (2500 MAX SPAN)
  //    - Floor Ledgers: 190x45 F7 T.P. bolted to RW1/RW2/RW3
  //    - Floor Joists: 190x45 LVL14 @ 450 CRS + Double Joists (DJ)
  //    - Setdown Floor Joists: 90x45 LVL14 @ 300 CRS (Ensuite & Bath)
  // =========================================================
  const bearerY = (BEARER_BOT + BEARER_TOP) / 2; // -0.305
  const joistY = (BEARER_TOP + JOIST_TOP) / 2;   // -0.115

  // 7a. Floor Bearers: 2/190x45 LVL14 (two laminated 45mm members = 90mm wide)
  //     E-W bearers on SE wall & internal SF2 pier lines (x = 0.16..19.84, resting on SW & NE engaged piers)
  for (const bz of [-0.24, BEARER_Z2, BEARER_Z1]) {
    addBox(structureGroup, 19.68, 0.19, 0.044, 10.0, bearerY, bz - 0.023, matLVL);
    addBox(structureGroup, 19.68, 0.19, 0.044, 10.0, bearerY, bz + 0.023, matLVL);
  }
  //     SW & NE N-S perimeter bearers sitting directly on SW (x=0.28) & NE (x=19.72) engaged piers per Section D (R26397-04)
  {
    // SW perimeter bearer (z = -7.88 .. -0.28)
    const swLen = 7.60;
    const swMidZ = (-7.88 + -0.28) / 2;
    addBox(structureGroup, 0.044, 0.19, swLen, 0.28 - 0.023, bearerY, swMidZ, matLVL);
    addBox(structureGroup, 0.044, 0.19, swLen, 0.28 + 0.023, bearerY, swMidZ, matLVL);

    // NE perimeter bearer (z = -6.54 .. -0.28)
    const neLen = 6.26;
    const neMidZ = (-6.54 + -0.28) / 2;
    addBox(structureGroup, 0.044, 0.19, neLen, 19.72 - 0.023, bearerY, neMidZ, matLVL);
    addBox(structureGroup, 0.044, 0.19, neLen, 19.72 + 0.023, bearerY, neMidZ, matLVL);
  }
  addEngLabel('FLOOR BEARERS · 2/190×45 LVL14', 12.0, bearerY - 0.14, BEARER_Z2, '#f5c26b');

  // 7b. Floor Ledgers: 190x45 F7 T.P. fixed straight along RW1 + RW2 (z = -7.88) & RW3
  addBox(structureGroup, 13.05, 0.19, 0.045, 6.62, joistY, -7.88, matTreatedPine);  // Continuous RW1 + RW2 ledger!
  addBox(structureGroup, 4.45, 0.19, 0.045, 17.65, joistY, -6.55, matTreatedPine);  // RW3 Living ledger
  addBox(structureGroup, 1.35, 0.19, 0.045, 13.88, joistY, -5.66, matTreatedPine);  // RW3 Entry ledger

  // 7c. Floor Joists: 190x45 LVL14 @ 450 CRS MAX (2700 MAX SPAN)
  //     (Using InstancedMesh for crisp 60fps performance across ~50 joists!)
  const joistList = [];
  const doubleJoistXs = [0.24, 3.40, 6.40, 13.15, 19.74];

  function getJoistZStart(x) {
    if (x < 6.48) return -7.88;
    if (x < 13.21) return -7.48;
    if (x < 15.26) return -6.24;
    if (x < 15.80) {
      const t = (x - 15.26) / (15.80 - 15.26);
      return -6.24 * (1 - t) + -6.52 * t;
    }
    return -6.52;
  }

  // Shower setdown zones per R26397-02 & R26397-09 (Ensuite & Main Bath)
  const setdowns = [
    { x0: 0.45, x1: 1.75, z0: -7.50, z1: -6.20 }, // Ensuite shower setdown
    { x0: 4.55, x1: 5.75, z0: -7.50, z1: -6.20 }, // Main Bath shower setdown
  ];

  function inSetdown(x) {
    return setdowns.find((s) => x >= s.x0 && x <= s.x1);
  }

  for (let x = 0.24; x <= 19.76; x += 0.45) {
    const zStart = getJoistZStart(x);
    const zEnd = -0.045; // Extends right to the SE boundary/rim joist at z = -0.022!
    const sd = inSetdown(x);
    if (sd) {
      // Main joist stops at south edge of shower setdown
      const lenMain = zEnd - sd.z1;
      if (lenMain > 0.2) {
        joistList.push({ x, z: (sd.z1 + zEnd) / 2, len: lenMain, h: 0.19, y: joistY });
      }
    } else {
      const len = zEnd - zStart;
      joistList.push({ x, z: (zStart + zEnd) / 2, len, h: 0.19, y: joistY });
    }
  }

  // Double Joists (DJ) under load-bearing walls & adjacent to shower setdowns
  for (const djx of [...doubleJoistXs, 0.43, 1.77, 4.53, 5.77]) {
    const zStart = getJoistZStart(djx);
    const zEnd = -0.045;
    joistList.push({ x: djx + 0.052, z: (zStart + zEnd) / 2, len: zEnd - zStart, h: 0.19, y: joistY });
  }

  // Continuous SE Rim / Boundary Joist (190x45 LVL14 @ z = -0.022) tying all floor joist ends together
  // and giving a solid structural face for the Deck Ledger to bolt directly onto!
  addBox(structureGroup, 19.64, 0.19, 0.045, 10.0, joistY, -0.0225, matLVL);

  // Setdown Floor Joists: 90x45 LVL14 @ 300 CRS MAX inside both shower setdowns (50mm drop)
  for (const sd of setdowns) {
    // Trimmer joists at south end of setdown
    addBox(structureGroup, sd.x1 - sd.x0, 0.19, 0.045, (sd.x0 + sd.x1) / 2, joistY, sd.z1, matLVL);
    for (let sx = sd.x0 + 0.15; sx <= sd.x1 - 0.10; sx += 0.30) {
      joistList.push({
        x: sx,
        z: (sd.z0 + sd.z1) / 2,
        len: sd.z1 - sd.z0,
        h: 0.09,
        y: -0.07 - 0.045, // 50mm setdown + 90mm joist depth
      });
    }
  }

  // Build InstancedMesh for all LVL14 floor joists
  {
    const geo = new THREE.BoxGeometry(0.045, 1, 1);
    const inst = new THREE.InstancedMesh(geo, matLVL, joistList.length);
    const dummy = new THREE.Object3D();
    joistList.forEach((j, i) => {
      dummy.position.set(j.x, j.y, j.z);
      dummy.scale.set(1, j.h, j.len);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    structureGroup.add(inst);
  }
  addEngLabel('FLOOR JOISTS · 190×45 LVL14 @ 450 CRS', 15.0, joistY - 0.12, -3.7, '#f5c26b');
  addEngLabel('SHOWER SETDOWN · 90×45 @ 300', 5.15, -0.22, -6.85, '#ff9f80');

  // =========================================================
  // 8. DECK STRUCTURAL STEEL & TIMBER FRAMING (R26397-09 / 10 / 12)
  //    - C.I.P. 150x150x12 Cast-In Base Plates on SF2
  //    - c1: 89x3.5 SHS Galvanized Steel Columns (3 posts @ z = 2.16)
  //    - Deck Bearer: 200 PFC Galvanized Steel C-Channel (3500 MAX SPAN)
  //    - Deck Ledger: 190x45 F7 T.P. @ z = 0.0
  //    - Deck Joists: 190x45 F7 T.P. @ 400 CRS + Noggings (Section L)
  //    - b4: 2/240x45 F7 T.P. Veranda Roof Beam
  // =========================================================
  {
    const deckX0 = 13.15; // Original plan deck length (x = 13.15..20.00)
    const deckX1 = 20.00;
    const roofX0 = 13.15;
    const deckY = -0.02;
    const pfcZ = 2.16;
    const deckJoistY = deckY - 0.03 - 0.095; // center y = -0.145
    const pfcTopY = deckY - 0.03 - 0.19;     // -0.24
    const pfcBotY = pfcTopY - 0.20;          // -0.44
    const pfcMidY = (pfcTopY + pfcBotY) / 2; // -0.34

    // 200 PFC Galvanized Steel C-Channel Deck Bearer (x = 13.15..20.00 along z = 2.16)
    const pfcLen = deckX1 - deckX0 + 0.04;
    const pfcMidX = (deckX0 + deckX1) / 2;
    addBox(structureGroup, pfcLen, 0.20, 0.010, pfcMidX, pfcMidY, pfcZ + 0.034, matGalvSteel); // Web
    addBox(structureGroup, pfcLen, 0.014, 0.075, pfcMidX, pfcTopY - 0.007, pfcZ, matGalvSteel); // Top flange
    addBox(structureGroup, pfcLen, 0.014, 0.075, pfcMidX, pfcBotY + 0.007, pfcZ, matGalvSteel); // Bottom flange

    // Three c1 (89x3.5 SHS) Steel Columns at x = 13.25, 16.55, 19.86 on C.I.P. base plates
    const underDeckC1Xs = [13.25, 16.55, 19.86];
    for (const cx of underDeckC1Xs) {
      const gY = terrainHeight(cx, pfcZ) + 0.05;
      // 150x150x12 C.I.P. Cast-In Base Plate + 2 anchor bolt heads (R26397-12)
      addBox(structureGroup, 0.16, 0.016, 0.16, cx, gY + 0.008, pfcZ, matGalvSteel);
      addBox(structureGroup, 0.022, 0.024, 0.022, cx - 0.055, gY + 0.02, pfcZ, matGalvSteel, false, false);
      addBox(structureGroup, 0.022, 0.024, 0.022, cx + 0.055, gY + 0.02, pfcZ, matGalvSteel, false, false);

      // Lower galvanized steel column from C.I.P. up to deck level
      const lowerH = deckY - gY;
      addBox(structureGroup, 0.089, lowerH, 0.089, cx, gY + lowerH / 2, pfcZ, matGalvSteel);

      // 10PL Cleat + M20 bolt plate connecting 200 PFC to c1 (Detail 3/09)
      addBox(structureGroup, 0.11, 0.16, 0.014, cx, pfcMidY, pfcZ - 0.048, matGalvSteel);

      // Upper veranda c1 column ONLY under the unchanged roof (x >= 13.25)
      if (cx >= 13.20) {
        const topRoofY = mainRoofY(pfcZ) - 0.06;
        const upperH = topRoofY - deckY;
        addBox(structureGroup, 0.089, upperH, 0.089, cx, deckY + upperH / 2, pfcZ, matDarkSteel);
      }
    }

    // b4 Veranda Roof Beam (2/240x45 F7 T.P.) stays unchanged across x = 13.15..20.00
    const b4Y = mainRoofY(pfcZ) - 0.14;
    const roofMidX = (roofX0 + deckX1) / 2;
    addBox(structureGroup, deckX1 - roofX0, 0.24, 0.045, roofMidX, b4Y, pfcZ - 0.025, matDarkSteel);
    addBox(structureGroup, deckX1 - roofX0, 0.24, 0.045, roofMidX, b4Y, pfcZ + 0.025, matDarkSteel);

    // Deck Ledger (190x45 F7 T.P.) bolted FLUSH to SE internal floor rim joist (x = 11.65..20.00)
    addBox(structureGroup, deckX1 - deckX0, 0.19, 0.045, pfcMidX, deckJoistY, 0.0225, matTreatedPine);
    for (let bx = deckX0 + 0.18; bx <= deckX1 - 0.15; bx += 0.30) {
      addBox(structureGroup, 0.036, 0.036, 0.014, bx, deckJoistY + 0.035, 0.050, matGalvSteel, false, false);
    }

    // Deck Joists: 190x45 F7 T.P. @ 400 CRS MAX (2.215m long, original depth) + Joist Hangers + Noggings
    const deckJoistXs = [];
    for (let dx = deckX0 + 0.06; dx <= deckX1 - 0.04; dx += 0.40) {
      deckJoistXs.push(dx);
    }
    deckJoistXs.push(deckX1 - 0.04);

    for (let i = 0; i < deckJoistXs.length; i++) {
      const dx = deckJoistXs[i];
      addBox(structureGroup, 0.045, 0.19, 2.215, dx, deckJoistY, 1.1525, matTreatedPine);
      addBox(structureGroup, 0.075, 0.15, 0.055, dx, deckJoistY - 0.025, 0.070, matGalvSteel, false, false);
      if (i < deckJoistXs.length - 1) {
        const nx = (dx + deckJoistXs[i + 1]) / 2;
        const nw = deckJoistXs[i + 1] - dx - 0.045;
        addBox(structureGroup, nw, 0.17, 0.045, nx, deckJoistY, pfcZ - 0.06, matTreatedPine);
        addBox(structureGroup, nw, 0.17, 0.045, nx, deckJoistY, 1.10, matTreatedPine);
      }
    }

    addEngLabel('200 PFC STEEL DECK BEARER', 16.55, pfcBotY - 0.14, pfcZ + 0.12, '#79c0ff');
    addEngLabel('c1 · 89×3.5 SHS ON C.I.P.', 19.86, terrainHeight(19.86, pfcZ) + 0.45, pfcZ + 0.15, '#79c0ff');
    addEngLabel('DECK JOISTS · 190×45 F7 @ 400', 18.2, deckJoistY - 0.15, 1.10, '#c8d98b');
  }

  // =========================================================
  // 9. SUBFLOOR SERVICES, DRAINAGE (PD26221-02/14/16 REV04) & PROCLIMA WRAP (PD26221-13)
  // =========================================================
  {
    const matStormwater = new THREE.MeshStandardMaterial({
      color: 0x3b82c4,
      roughness: 0.42,
      metalness: 0.08,
    });
    const matSewer = new THREE.MeshStandardMaterial({
      color: 0xd9a87e,
      roughness: 0.48,
      metalness: 0.05,
    });
    const matAppliance = new THREE.MeshStandardMaterial({
      color: 0xd8dce0,
      roughness: 0.38,
      metalness: 0.35,
    });
    const matProClima = new THREE.MeshStandardMaterial({
      color: 0x263240,
      roughness: 0.85,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });

    // Subtle ProClima Extasana under-joist weather barrier laid above bearers (PD26221-13 Section C)
    const wrap1 = new THREE.Mesh(new THREE.PlaneGeometry(13.0, 7.6), matProClima);
    wrap1.rotation.x = Math.PI / 2;
    wrap1.position.set(6.7, BEARER_TOP + 0.002, -4.0);
    structureGroup.add(wrap1);
    const wrap2 = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.4), matProClima);
    wrap2.rotation.x = Math.PI / 2;
    wrap2.position.set(16.5, BEARER_TOP + 0.002, -3.4);
    structureGroup.add(wrap2);

    function addPipe(parent, p0, p1, radius = 0.05, mat = matPVC) {
      const v0 = new THREE.Vector3(...p0);
      const v1 = new THREE.Vector3(...p1);
      const dir = new THREE.Vector3().subVectors(v1, v0);
      const len = dir.length();
      if (len < 0.01) return;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), mat);
      cyl.position.copy(v0).addScaledVector(dir, 0.5);
      cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      parent.add(cyl);
    }

    // 9a. Under-floor Sanitary / Sewer (DN100, min 1:60 fall -> SE TasWater connection INV 84.36)
    addPipe(drainageGroup, [1.4, -0.52, -6.5], [10.9, -0.70, -2.0], 0.052, matSewer);
    addPipe(drainageGroup, [1.4, -0.52, -6.5], [1.4, -0.02, -6.5], 0.045, matSewer);
    addPipe(drainageGroup, [5.1, -0.60, -6.5], [5.1, -0.02, -6.5], 0.045, matSewer);
    addPipe(drainageGroup, [5.1, -0.60, -6.5], [5.1, -0.60, -5.0], 0.045, matSewer);
    addPipe(drainageGroup, [10.9, -0.70, -2.0], [10.9, -0.02, -2.0], 0.045, matSewer);
    addPipe(drainageGroup, [14.8, -0.78, -2.4], [14.8, -0.02, -2.4], 0.045, matSewer);
    // Exterior SE sewer run with ORG + IO -> SE easement TasWater sewer connection
    addPipe(drainageGroup, [10.9, -0.70, -2.0], [10.9, terrainHeight(10.9, 0.6) - 0.12, 0.6], 0.052, matSewer);
    addPipe(drainageGroup, [14.8, -0.78, -2.4], [14.8, terrainHeight(14.8, 0.6) - 0.12, 0.6], 0.052, matSewer);
    addPipe(drainageGroup, [10.9, terrainHeight(10.9, 0.6) - 0.12, 0.6], [19.8, terrainHeight(19.8, 4.2) - 0.18, 4.2], 0.052, matSewer);
    // ORG (Overflow Relief Gully) beside Utility/SE wall
    const orgY = terrainHeight(10.4, 0.55);
    addBox(drainageGroup, 0.22, 0.08, 0.22, 10.4, orgY + 0.04, 0.55, matConcrete, false, true);
    addBox(drainageGroup, 0.16, 0.02, 0.16, 10.4, orgY + 0.085, 0.55, matVentGrille, false, false);

    // 9b. 4 x 450x450 Grated Surface Drainage Pits (GP) per PD26221-02 & 14 Rev04
    //     Driveway pits are lifted +0.125m to sit flush on top of the raised concrete driveway slab!
    const gpCoords = [
      [-0.75, -14.35, 0.0],   // NW garage batter pit (on cut earth)
      [-0.75, -0.35, 0.0],    // SW house corner pit (on cut earth)
      [6.95, -8.50, 0.125],   // Garage/driveway retaining corner pit (strictly outside z=-8.04 wall on driveway!)
      [13.75, -8.40, 0.125],  // Driveway/entry apron pit (strictly outside z=-8.04 wall on driveway!)
    ];
    for (const [gx, gz, lift] of gpCoords) {
      const gy = terrainHeight(gx, gz) + lift;
      addBox(drainageGroup, 0.45, 0.14, 0.45, gx, gy - 0.05, gz, matConcrete, false, true);
      addBox(drainageGroup, 0.41, 0.025, 0.41, gx, gy + 0.025, gz, matVentGrille, false, true);
    }
    addEngLabel('450×450 GRATED PIT (GP)', -0.75, terrainHeight(-0.75, -0.35) + 0.35, -0.35, '#79c0ff');
    addEngLabel('450×450 DRIVEWAY PIT (GP)', 6.95, terrainHeight(6.95, -7.85) + 0.45, -7.85, '#79c0ff');

    // 9c. Uphill Batter 100mm AG Drain behind NW & SW garage cut (PD26221-02/14 Rev04)
    const agNw0 = [-0.75, terrainHeight(-0.75, -14.35) - 0.08, -14.35];
    const agNw1 = [6.65, terrainHeight(6.65, -14.35) - 0.08, -14.35];
    const agSw1 = [-0.75, terrainHeight(-0.75, -0.35) - 0.08, -0.35];
    addPipe(drainageGroup, agNw0, agNw1, 0.05, matAgDrain);
    addPipe(drainageGroup, agNw0, agSw1, 0.05, matAgDrain);

    // 9d. 7 x DN90 External Downpipes (D.P.) mounted PROUD on the exterior wall/post faces
    //     + top eave-offset elbows into the gutters + DN100 Stormwater trunk -> SE Council Lot Connection (PD26221-10/14)
    const dpSpecs = [
      { x: 5.85, zWall: -14.22, zGutter: -14.62, topY: 3.18 }, // Garage NW gutter D.P. 1 (PD26221-10/14)
      { x: 6.18, zWall: -14.22, zGutter: -14.62, topY: 3.18 }, // Garage NW gutter D.P. 2 (PD26221-10/14)
      { x: 0.25, zWall: 0.07,   zGutter: 0.54,   topY: 3.18 }, // House SE SW corner D.P. (PD26221-10/14)
      { x: 3.65, zWall: 0.07,   zGutter: 0.54,   topY: 3.18 }, // House SE pier between W6 & W5 (PD26221-10/14)
      { x: 11.75, zWall: 0.07,  zGutter: 0.54,   topY: 3.18 }, // House SE right of W3 / left of stairs (PD26221-10/14)
      { x: 13.28, zWall: 2.34,  zGutter: 2.74,   topY: 2.78 }, // Deck SE west corner D.P. (PD26221-10/14)
      { x: 19.90, zWall: 2.34,  zGutter: 2.74,   topY: 2.78 }, // Deck SE east corner D.P. (PD26221-10/14)
    ];
    for (const dp of dpSpecs) {
      const gy = terrainHeight(dp.x, dp.zWall);
      const elbowY = dp.topY - 0.34;
      // Vertical external downpipe proud of exterior cladding/fascia
      addPipe(drainageGroup, [dp.x, gy - 0.10, dp.zWall], [dp.x, elbowY, dp.zWall], 0.045, matDarkSteel);
      // Angled eave-offset elbow connecting vertical pipe cleanly into the eaves gutter
      addPipe(drainageGroup, [dp.x, elbowY, dp.zWall], [dp.x, dp.topY, dp.zGutter], 0.045, matDarkSteel);
    }
    // Stormwater main trunk along SW & SE perimeter to SE Council Stormwater Connection
    addPipe(drainageGroup, [-0.75, terrainHeight(-0.75, -0.35) - 0.14, -0.35], [0.25, terrainHeight(0.25, 0.45) - 0.14, 0.45], 0.052, matStormwater);
    addPipe(drainageGroup, [0.25, terrainHeight(0.25, 0.45) - 0.14, 0.45], [13.30, terrainHeight(13.30, 2.55) - 0.14, 2.55], 0.052, matStormwater);
    addPipe(drainageGroup, [13.30, terrainHeight(13.30, 2.55) - 0.14, 2.55], [20.5, terrainHeight(20.5, 3.6) - 0.16, 3.6], 0.052, matStormwater);
    addEngLabel('DN100 STORMWATER -> COUNCIL', 16.8, terrainHeight(16.8, 2.95) + 0.25, 2.95, '#79c0ff');

    // 9e. External Services per PD26221-14 & 16 Rev04:
    //     - Hot Water Cylinder (HWC) on exterior SW wall beside Ensuite
    const hwcY = terrainHeight(-0.34, -7.05);
    addBox(structureGroup, 0.68, 0.08, 0.68, -0.36, hwcY + 0.04, -7.05, matConcrete, true, true);
    const hwcTank = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 1.58, 18), matAppliance);
    hwcTank.position.set(-0.36, hwcY + 0.87, -7.05);
    hwcTank.castShadow = true;
    structureGroup.add(hwcTank);
    addEngLabel('HWC (HOT WATER CYLINDER)', -0.36, hwcY + 1.85, -7.05, '#ffd166');

    //     - Livability audit item 8: R1.3 closed-cell lagged hot-water trunk, hung below
    //       the bearers (y=-0.45), plus a 16mm small-bore branch to the Kitchen sink.
    {
      const matLagging = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.9 });
      const matCopperPex = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.5 });
      const y = -0.45;
      const trunk = [
        [-0.09, hwcY + 0.15, -7.05], [0.11, hwcY + 0.15, -7.05], // through SW wall
        [0.11, y, -7.05],                                       // down inside wall cavity
        [0.60, y, -7.05], [0.60, y, -4.30], [13.60, y, -4.30],  // under Hall (between bearer lines)
      ];
      for (let i = 1; i < trunk.length; i++) addPipe(drainageGroup, trunk[i - 1], trunk[i], 0.032, matLagging);
      const branch = [
        [13.60, y, -4.30], [15.22, y, -4.30], [15.22, y, -1.15], [15.22, 0.45, -1.15], // up into sink cabinet
      ];
      for (let i = 1; i < branch.length; i++) addPipe(drainageGroup, branch[i - 1], branch[i], 0.014, matCopperPex);
      addEngLabel('LAGGED HOT TRUNK (R1.3) + 16mm KITCHEN BRANCH', 7.0, y - 0.12, -4.30, '#ff8f70');
    }

    //     - Heat Pump Outdoor Unit (H.P.) mounted UNDER REAR DECK against SE masonry wall (PD26221-16)
    const hpX = 16.55;
    const hpZ = 0.28;
    const hpY = terrainHeight(hpX, hpZ);
    addBox(structureGroup, 0.96, 0.08, 0.48, hpX, hpY + 0.04, hpZ, matConcrete, true, true);
    addBox(structureGroup, 0.86, 0.68, 0.34, hpX, hpY + 0.42, hpZ, matAppliance, true, true);
    // Fan grille circle on front face of heat pump outdoor unit
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 20), matVentGrille);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(hpX - 0.12, hpY + 0.44, hpZ + 0.175);
    structureGroup.add(fan);
    addEngLabel('H.P. OUTDOOR UNIT (UNDER DECK)', hpX, hpY + 0.96, hpZ + 0.1, '#ffd166');
  }

  // =========================================================
  // 10. SUBFLOOR INSPECTION WORK LIGHTS (WARM LED STRIPS / BULBS)
  // =========================================================
  const subfloorLights = [];
  const lightPositions = [
    [3.5, -0.55, -3.8],
    [8.8, -0.55, -3.8],
    [14.2, -0.55, -3.8],
    [17.8, -0.55, -2.2],
    [16.5, -0.55, 1.1], // Under-deck inspection light
  ];
  for (const [lx, ly, lz] of lightPositions) {
    const l = new THREE.PointLight(0xffdca8, 0.0, 11.5, 1.45);
    l.position.set(lx, ly, lz);
    root.add(l);
    subfloorLights.push(l);
  }

  function setSkirtVisible(visible) {
    skirtGroup.visible = visible;
  }

  function setLabelsVisible(visible) {
    labelsGroup.visible = visible;
  }

  function setDrainageVisible(visible) {
    drainageGroup.visible = visible;
  }

  function setInspectionLight(intensity) {
    for (const l of subfloorLights) {
      l.intensity = intensity;
    }
  }

  return {
    group: root,
    structureGroup,
    skirtGroup,
    labelsGroup,
    drainageGroup,
    setSkirtVisible,
    setLabelsVisible,
    setDrainageVisible,
    setInspectionLight,
  };
}
