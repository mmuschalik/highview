import * as THREE from 'three';
import { mainRoofY, garageRoofY } from './terrain.js';

/**
 * Builds a structurally accurate 3D Timber & Steel Wall + Roof Framing View
 * faithful to R26397-10 (Steel & Timber Marking Plan), R26397-11 (Roof Framing Plan),
 * R26397-13/14 (Wind Bracing Plan), and PD26221-11/12/13 (Sections A, B, C).
 *
 * Includes:
 *  - Complete external & internal load-bearing stud walls (MGP10 @ 450 crs) with king + trimmer studs
 *  - Double studs (ds = 2/140x45 MGP12) around NE raked windows & W1 sliding door
 *  - LVL/HW lintels (L1-L4, b1, b2, b3) + solid sill trimmers + noggings @ 1200 crs
 *  - Wind bracing: BR(A)/BR(B) structural plywood panels + BR(C) galvanized diagonal cross-straps
 *  - Triangulated Warren/Pratt roof trusses @ 900 crs (diagonal + vertical webs!)
 *  - Girder Trusses (GT) + 240x45 LVL14 rafters over Master/Ensuite/WIR per R26397-11
 *  - Triangulated Parallel Chord Trusses over raked Living/Dining + 190x45 LVL14 veranda rafters
 *  - Strongback ceiling binders, roof battens @ 900 crs, and galvanized top-chord diagonal wind bracing
 */
export function buildFraming(textures) {
  const group = new THREE.Group();
  group.name = 'Timber_And_Steel_Framing_R26397';
  group.visible = false;

  const matStud = new THREE.MeshStandardMaterial({
    map: textures.timber.map,
    color: 0xdcb47c,
    roughness: 0.72,
  });

  const matLVL = new THREE.MeshStandardMaterial({
    map: textures.timber.map,
    color: 0xc9873e,
    roughness: 0.64,
  });

  const matPlyBrace = new THREE.MeshStandardMaterial({
    map: textures.timber.map,
    color: 0xb9854a,
    roughness: 0.78,
  });

  const matStrap = new THREE.MeshStandardMaterial({
    color: 0xaab6c2,
    roughness: 0.34,
    metalness: 0.80,
  });

  const studBoxes = [];
  const lvlBoxes = [];
  const strapBoxes = [];

  // Generic oriented member helper (builds an exact box from 3D point A to 3D point B!)
  const _vA = new THREE.Vector3();
  const _vB = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _quat = new THREE.Quaternion();

  function pushMember(arr, p0, p1, w, d) {
    _vA.set(p0[0], p0[1], p0[2]);
    _vB.set(p1[0], p1[1], p1[2]);
    _dir.subVectors(_vB, _vA);
    const len = _dir.length();
    if (len < 0.02) return;
    const mid = _vA.clone().addScaledVector(_dir, 0.5);
    _quat.setFromUnitVectors(_up, _dir.normalize());
    arr.push({ pos: mid, quat: _quat.clone(), scale: new THREE.Vector3(w, len, d) });
  }

  function pushAxisBox(arr, x, y, z, w, h, d, rotY = 0, rotZ = 0) {
    const e = new THREE.Euler(0, rotY, rotZ, 'YXZ');
    const q = new THREE.Quaternion().setFromEuler(e);
    arr.push({
      pos: new THREE.Vector3(x, y, z),
      quat: q,
      scale: new THREE.Vector3(w, h, d),
    });
  }

  /**
   * Builds a complete framed timber wall with bottom plate, double top plate,
   * studs @ 450 crs, king + jack/trimmer studs under every lintel, noggings @ 1200 crs,
   * lintels, and R26397-13 wind bracing units.
   */
  function addFramedWall({
    x0, z0, x1, z1,
    baseY = 0,
    topYFn,
    studDepth = 0.09,
    openings = [], // [{ u0, u1, sill, head, lintelH, rakedSlope, doubleStud }]
    plyBraces = [],
    crossBraces = [],
  }) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    const ang = Math.atan2(-dz, dx);
    const ux = dx / len;
    const uz = dz / len;

    const toWorld = (u, y, nOff = 0) => [
      x0 + ux * u - uz * nOff,
      y,
      z0 + uz * u + ux * nOff,
    ];

    const getTopY = (u) => {
      const p = toWorld(u, 0);
      return typeof topYFn === 'function' ? topYFn(p[0], p[2], u) : topYFn;
    };

    // Bottom plate
    {
      const mid = toWorld(len / 2, baseY + 0.0225);
      pushAxisBox(studBoxes, mid[0], mid[1], mid[2], len, 0.045, studDepth, ang);
    }

    // Double top plate (2 x 45mm = 90mm)
    {
      const yA = getTopY(0);
      const yB = getTopY(len);
      const topLen = Math.hypot(len, yB - yA);
      const slopeAng = Math.atan2(yB - yA, len);
      const mid = toWorld(len / 2, (yA + yB) / 2 - 0.045);
      pushAxisBox(studBoxes, mid[0], mid[1], mid[2], topLen, 0.09, studDepth, ang, slopeAng);
    }

    // Regular studs @ 450 crs
    const studUs = [0.025];
    for (let u = 0.45; u < len - 0.08; u += 0.45) studUs.push(u);
    studUs.push(len - 0.025);

    for (const u of studUs) {
      const topY = getTopY(u) - 0.09;
      const hit = openings.find((o) => u > o.u0 - 0.02 && u < o.u1 + 0.02);
      if (hit) {
        // Cripple stud below sill
        if (hit.sill > baseY + 0.10) {
          const h = hit.sill - baseY - 0.045;
          const p = toWorld(u, baseY + 0.045 + h / 2);
          pushAxisBox(studBoxes, p[0], p[1], p[2], 0.045, h, studDepth, ang);
        }
        // Jack stud above lintel
        const opHeadAtU = hit.head + (u - hit.u0) * (hit.rakedSlope || 0);
        const lintelTop = opHeadAtU + (hit.lintelH || 0.19);
        if (topY > lintelTop + 0.05) {
          const h = topY - lintelTop;
          const p = toWorld(u, lintelTop + h / 2);
          pushAxisBox(studBoxes, p[0], p[1], p[2], 0.045, h, studDepth, ang);
        }
      } else {
        const h = Math.max(0.08, topY - baseY - 0.045);
        const p = toWorld(u, baseY + 0.045 + h / 2);
        pushAxisBox(studBoxes, p[0], p[1], p[2], 0.045, h, studDepth, ang);
      }
    }

    // Openings: King Studs (full height), Trimmer/Jack Studs (carrying lintel down to bottom plate!), Lintels & Sills
    for (const op of openings) {
      const opW = op.u1 - op.u0;
      const midU = (op.u0 + op.u1) / 2;
      const lh = op.lintelH || 0.19;
      const headSlope = op.rakedSlope || 0;
      const headL = op.head;
      const headR = op.head + opW * headSlope;

      // Left & Right Trimmer/Jack studs directly supporting lintel ends down to bottom plate
      for (const [tu, headY] of [[op.u0 - 0.0225, headL], [op.u1 + 0.0225, headR]]) {
        const h = Math.max(0.1, headY - baseY - 0.045);
        const p = toWorld(tu, baseY + 0.045 + h / 2);
        pushAxisBox(studBoxes, p[0], p[1], p[2], 0.045, h, studDepth, ang);
      }

      // Left & Right Full-Height King Studs (+ Double Stud `ds` if specified on R26397-10!)
      const kingOffsets = op.doubleStud ? [0.068, 0.114] : [0.068];
      for (const off of kingOffsets) {
        for (const ku of [op.u0 - off, op.u1 + off]) {
          if (ku < 0.02 || ku > len - 0.02) continue;
          const h = Math.max(0.1, getTopY(ku) - 0.09 - baseY - 0.045);
          const p = toWorld(ku, baseY + 0.045 + h / 2);
          pushAxisBox(op.doubleStud ? lvlBoxes : studBoxes, p[0], p[1], p[2], 0.045, h, studDepth, ang);
        }
      }

      // Lintel resting solidly on left & right trimmer studs
      if (headSlope !== 0) {
        const lLen = Math.hypot(opW + 0.09, headR - headL);
        const sAng = Math.atan2(headR - headL, opW);
        const p = toWorld(midU, (headL + headR) / 2 + lh / 2);
        pushAxisBox(lvlBoxes, p[0], p[1], p[2], lLen, lh, studDepth, ang, sAng);
      } else {
        const p = toWorld(midU, headL + lh / 2);
        pushAxisBox(lvlBoxes, p[0], p[1], p[2], opW + 0.09, lh, studDepth, ang);
      }

      // Sill trimmer
      if (op.sill > baseY + 0.08) {
        const ps = toWorld(midU, op.sill - 0.0225);
        pushAxisBox(studBoxes, ps[0], ps[1], ps[2], opW, 0.045, studDepth, ang);
      }
    }

    // Horizontal Noggings @ 1200mm crs
    for (const nogY of [baseY + 1.20, baseY + 2.40]) {
      let cur = 0.05;
      const sortedOps = [...openings].sort((a, b) => a.u0 - b.u0);
      for (const op of sortedOps) {
        const maxH = Math.max(op.head, op.head + (op.u1 - op.u0) * (op.rakedSlope || 0)) + (op.lintelH || 0.19);
        if (nogY > op.sill && nogY < maxH) {
          if (op.u0 - 0.09 - cur > 0.15) {
            const midU = (cur + op.u0 - 0.09) / 2;
            if (nogY < getTopY(midU) - 0.18) {
              const p = toWorld(midU, nogY);
              pushAxisBox(studBoxes, p[0], p[1], p[2], op.u0 - 0.09 - cur, 0.045, studDepth * 0.92, ang);
            }
          }
          cur = op.u1 + 0.09;
        }
      }
      if (len - 0.05 - cur > 0.15) {
        const midU = (cur + len - 0.05) / 2;
        if (nogY < getTopY(midU) - 0.18) {
          const p = toWorld(midU, nogY);
          pushAxisBox(studBoxes, p[0], p[1], p[2], len - 0.05 - cur, 0.045, studDepth * 0.92, ang);
        }
      }
    }

    // Plywood Bracing Units BR(A)/BR(B) (R26397-13/14)
    for (const br of plyBraces) {
      const bw = br.u1 - br.u0;
      const midU = (br.u0 + br.u1) / 2;
      const bh = Math.min(2.45, getTopY(midU) - baseY - 0.10);
      const p = toWorld(midU, baseY + 0.045 + bh / 2, studDepth * 0.54);
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.012), matPlyBrace);
      m.position.set(p[0], p[1], p[2]);
      m.rotation.y = ang;
      m.castShadow = true;
      group.add(m);
    }

    // Diagonal Metal Tension Strap Cross-Bracing BR(C) (R26397-13/14)
    for (const cb of crossBraces) {
      const uA = cb.u0;
      const uB = cb.u1;
      const yBot = baseY + 0.045;
      const yTop = Math.min(baseY + 2.46, Math.min(getTopY(uA), getTopY(uB)) - 0.09);
      pushMember(strapBoxes, toWorld(uA, yBot, studDepth * 0.52), toWorld(uB, yTop, studDepth * 0.52), 0.032, 0.005);
      pushMember(strapBoxes, toWorld(uB, yBot, studDepth * 0.52), toWorld(uA, yTop, studDepth * 0.52), 0.032, 0.005);
    }
  }

  // =========================================================
  // 1. ALL EXTERNAL & INTERNAL TIMBER WALL FRAMES (R26397-10 & 13)
  // =========================================================
  const rakedSlope = Math.tan((10.0 * Math.PI) / 180);

  // SE Rear Wall (z = -0.11, x = 0.05..19.95)
  addFramedWall({
    x0: 0.05, z0: -0.11, x1: 19.95, z1: -0.11,
    topYFn: () => mainRoofY(-0.11) - 0.18,
    studDepth: 0.14,
    openings: [
      { u0: 1.10, u1: 2.91, sill: 0.65, head: 2.15, lintelH: 0.15 },
      { u0: 4.335, u1: 5.835, sill: 0.65, head: 2.15, lintelH: 0.15 },
      { u0: 7.425, u1: 8.925, sill: 0.65, head: 2.15, lintelH: 0.15 },
      { u0: 10.39, u1: 11.40, sill: 0.35, head: 2.15, lintelH: 0.14 }, // W3 moved west of the laundry|pantry wall
      { u0: 13.70, u1: 14.61, sill: 0.35, head: 2.15, lintelH: 0.14 },
      { u0: 15.80, u1: 18.81, sill: 0.02, head: 2.12, lintelH: 0.24, doubleStud: true }, // W1 + b3 + ds!
    ],
    plyBraces: [
      { u0: 0.10, u1: 1.00 },
      { u0: 6.20, u1: 7.15 },
      { u0: 12.20, u1: 13.15 },
      { u0: 18.95, u1: 19.85 },
    ],
  });

  // NE Raked Front Wall (x = 19.88, z = 0.0..-6.68) — 140x45 MGP10 + double studs (ds) + b2
  addFramedWall({
    x0: 19.88, z0: 0.0, x1: 19.88, z1: -6.68,
    topYFn: (_, z) => mainRoofY(z) - 0.18,
    studDepth: 0.14,
    openings: [
      { u0: 0.78, u1: 1.69, sill: 0.40, head: 2.46, lintelH: 0.20, rakedSlope, doubleStud: true },
      { u0: 2.415, u1: 3.325, sill: 0.40, head: 2.75, lintelH: 0.20, rakedSlope, doubleStud: true },
      { u0: 4.05, u1: 6.53, sill: 1.935, head: 3.31, lintelH: 0.29, rakedSlope, doubleStud: true },
    ],
  });

  // NW Living Wall (z = -6.58, x = 15.80..19.95)
  addFramedWall({
    x0: 15.80, z0: -6.58, x1: 19.95, z1: -6.58,
    topYFn: () => mainRoofY(-6.58) - 0.18,
    studDepth: 0.14,
    openings: [{ u0: 0.70, u1: 2.81, sill: 2.25, head: 2.75, lintelH: 0.19 }],
    plyBraces: [{ u0: 3.00, u1: 3.95 }],
  });

  // Recessed Entry Walls (151° splay + 2083mm Door 1 wall @ z=-6.38 + W8 return wall)
  addFramedWall({
    x0: 15.26, z0: -6.38, x1: 15.80, z1: -6.58,
    topYFn: (_, z) => mainRoofY(z) - 0.18,
    studDepth: 0.14,
  });
  addFramedWall({
    x0: 13.21, z0: -6.38, x1: 15.26, z1: -6.38,
    topYFn: () => mainRoofY(-6.38) - 0.18,
    studDepth: 0.14,
    openings: [{ u0: 0.70, u1: 1.72, sill: 0.0, head: 2.12, lintelH: 0.14 }], // Door 1 (700mm clear of west wall!)
  });
  addFramedWall({
    x0: 13.21, z0: -6.38, x1: 13.21, z1: -8.00,
    topYFn: (_, z) => mainRoofY(z) - 0.18,
    studDepth: 0.14,
    openings: [{ u0: 0.56, u1: 1.17, sill: 0.34, head: 2.14, lintelH: 0.14 }], // W8 centered
  });

  // NW Office / Bath / Hall Wall (z = -7.54, x = 6.48..13.21)
  addFramedWall({
    x0: 6.48, z0: -7.54, x1: 13.21, z1: -7.54,
    topYFn: () => mainRoofY(-7.54) - 0.18,
    studDepth: 0.14,
    plyBraces: [
      { u0: 0.15, u1: 1.05 },
      { u0: 1.60, u1: 2.50 },
      { u0: 5.50, u1: 6.45 },
    ],
  });

  // Garage NE Front Wall around 5.1m Roller Door (x = 6.36, z = -7.64..-14.02)
  addFramedWall({
    x0: 6.36, z0: -7.64, x1: 6.36, z1: -14.02,
    baseY: 0.56,
    topYFn: (_, z) => (z > -8.145 ? mainRoofY(z) - 0.18 : garageRoofY(z) - 0.18),
    studDepth: 0.14,
    openings: [{ u0: 0.65, u1: 5.75, sill: 0.56, head: 2.66, lintelH: 0.24 }], // 5.1m garage door + b1
  });

  // SW Gable Wall (x = 0.11, z = 0.0..-14.13)
  addFramedWall({
    x0: 0.11, z0: 0.0, x1: 0.11, z1: -8.145,
    topYFn: (_, z) => mainRoofY(z) - 0.18,
    studDepth: 0.14,
    openings: [{ u0: 5.25, u1: 6.76, sill: 1.65, head: 2.25, lintelH: 0.15 }],
    plyBraces: [{ u0: 0.25, u1: 1.15 }, { u0: 3.80, u1: 4.70 }],
  });
  addFramedWall({
    x0: 0.11, z0: -8.145, x1: 0.11, z1: -14.13,
    baseY: 0.56,
    topYFn: (_, z) => garageRoofY(z) - 0.18,
    studDepth: 0.14,
    openings: [{ u0: 4.04, u1: 4.96, sill: 0.56, head: 2.66, lintelH: 0.14 }],
    plyBraces: [{ u0: 0.40, u1: 1.30 }, { u0: 5.05, u1: 5.90 }],
  });

  // Garage NW Wall & Dividing Wall
  addFramedWall({
    x0: 0.11, z0: -14.02, x1: 6.36, z1: -14.02,
    baseY: 0.56,
    topYFn: () => garageRoofY(-14.02) - 0.18,
    studDepth: 0.14,
    plyBraces: [{ u0: 0.20, u1: 1.10 }, { u0: 5.15, u1: 6.05 }],
  });
  addFramedWall({
    x0: 0.11, z0: -8.04, x1: 6.36, z1: -8.04,
    baseY: 0.56,
    topYFn: () => 4.65 - 0.18,
    studDepth: 0.14,
    crossBraces: [{ u0: 0.40, u1: 2.40 }, { u0: 3.80, u1: 5.80 }],
  });

  // Internal Load-Bearing & Partition Walls (Hallway, Bedrooms, Ensuite, WIR, Bath, WC, Office, Kitchen)
  addFramedWall({
    x0: 0.20, z0: -4.00, x1: 13.15, z1: -4.00,
    topYFn: () => 2.55,
    studDepth: 0.09,
    crossBraces: [{ u0: 4.2, u1: 6.1 }, { u0: 8.6, u1: 10.5 }],
  });
  addFramedWall({
    x0: 3.55, z0: -5.00, x1: 13.15, z1: -5.00,
    topYFn: () => 2.55,
    studDepth: 0.09,
    crossBraces: [{ u0: 2.2, u1: 4.1 }, { u0: 6.4, u1: 8.3 }],
  });
  for (const wx of [3.40, 6.40, 9.40, 13.15]) {
    addFramedWall({
      x0: wx, z0: -4.00, x1: wx, z1: -0.20,
      topYFn: () => (wx === 13.15 ? 2.75 : 2.55),
      studDepth: 0.09,
      crossBraces: [{ u0: 0.5, u1: 2.5 }],
    });
  }
  for (const [wx, zEnd] of [[2.10, -4.00], [3.55, -4.00], [6.30, -5.00], [8.70, -5.00]]) {
    addFramedWall({
      x0: wx, z0: -7.50, x1: wx, z1: zEnd,
      topYFn: () => 2.55,
      studDepth: 0.09,
      crossBraces: wx === 3.55 || wx === 6.30 ? [{ u0: 0.4, u1: 2.2 }] : [],
    });
  }
  addFramedWall({
    x0: 15.16, z0: -6.38, x1: 15.16, z1: -5.00,
    topYFn: () => 2.55,
    studDepth: 0.09,
  });

  // =========================================================
  // 2. TRIANGULATED ROOF TRUSSES, GIRDER TRUSSES (GT) & RAFTERS (R26397-11)
  // =========================================================
  /**
   * Builds a true triangulated Warren/Pratt skillion truss in the Y-Z plane at position `x`.
   * Connects top chord nodes & bottom chord nodes with BOTH vertical posts AND alternating diagonals!
   */
  function addSkillionTruss(x, zTop0, zTop1, zBot0, zBot1, topYFn, botYFn, panels = 5, isGirder = false) {
    const arr = isGirder ? lvlBoxes : studBoxes;
    const w = isGirder ? 0.09 : 0.045; // Double-ply 90mm for Girder Trusses (GT)!

    // Top chord (with eave overhang)
    pushMember(arr, [x, topYFn(zTop0), zTop0], [x, topYFn(zTop1), zTop1], w, 0.09);
    // Bottom chord
    pushMember(arr, [x, botYFn(zBot0), zBot0], [x, botYFn(zBot1), zBot1], w, 0.09);

    // Triangulated internal web nodes along [zBot0 .. zBot1]
    const topNodes = [];
    const botNodes = [];
    for (let i = 0; i <= panels; i++) {
      const t = i / panels;
      const z = zBot0 + (zBot1 - zBot0) * t;
      topNodes.push([x, topYFn(z), z]);
      botNodes.push([x, botYFn(z), z]);
    }

    for (let i = 0; i <= panels; i++) {
      // Vertical post at each node
      pushMember(arr, botNodes[i], topNodes[i], w * 0.85, 0.07);
      // Alternating diagonal web connecting panel i to i+1 (true triangulation!)
      if (i < panels) {
        if (i % 2 === 0) {
          pushMember(arr, botNodes[i], topNodes[i + 1], w * 0.85, 0.07);
        } else {
          pushMember(arr, topNodes[i], botNodes[i + 1], w * 0.85, 0.07);
        }
      }
    }
  }

  // 2a. Garage 13° Triangulated Skillion Trusses @ 900 crs (x = 0.25..6.35)
  for (let x = 0.25; x <= 6.35; x += 0.90) {
    addSkillionTruss(
      x,
      -14.55, -8.145,
      -14.02, -8.145,
      (z) => garageRoofY(z) - 0.04,
      () => 0.56 + 2.44,
      5,
      false
    );
  }

  // 2b. Master/Ensuite/WIR Wing (x = 0.20..3.55):
  //     R26397-11 specifies 240x45 LVL14 Roof Rafters @ 900 crs spanning E-W into Girder Truss (GT) at x=3.55!
  addSkillionTruss(
    3.55,
    -8.145, 0.48,
    -7.54, -0.11,
    (z) => mainRoofY(z) - 0.04,
    () => 2.58,
    6,
    true // GT Girder Truss!
  );
  for (let z = -7.60; z <= 0.40; z += 0.90) {
    pushMember(lvlBoxes, [0.11, mainRoofY(z) - 0.12, z], [3.55, mainRoofY(z) - 0.12, z], 0.045, 0.24);
  }

  // 2c. Main Bedroom/Bath/Office Wing 10° Triangulated Skillion Trusses @ 900 crs (x = 4.45..13.15)
  for (let x = 4.45; x <= 13.20; x += 0.90) {
    const isGT = Math.abs(x - 13.15) < 0.35;
    addSkillionTruss(
      x,
      -8.145, 0.48,
      -7.54, -0.11,
      (z) => mainRoofY(z) - 0.04,
      () => 2.58,
      6,
      isGT
    );
  }

  // 2d. Living/Dining/Kitchen Triangulated Parallel Chord Trusses @ 900 crs (x = 13.85..20.05)
  //     + 190x45 LVL14 Veranda Roof Rafters cantilevering cleanly over deck to b4 beam!
  for (let x = 13.85; x <= 20.10; x += 0.90) {
    const zStart = x < 15.4 ? -7.54 : -6.68;
    const zTop0 = -8.15;
    const zTop1 = 2.68;
    const chordDepth = 0.38;

    // Parallel chord triangulated truss across Living/Dining (zStart .. -0.11)
    addSkillionTruss(
      x,
      zTop0, zTop1,
      zStart, -0.11,
      (z) => mainRoofY(z) - 0.04,
      (z) => mainRoofY(z) - 0.04 - chordDepth,
      7,
      false
    );

    // 190x45 LVL14 Veranda Rafters from SE wall (z=-0.11) out over deck to outer fascia (z=2.68)
    pushMember(
      lvlBoxes,
      [x, mainRoofY(-0.11) - 0.12, -0.11],
      [x, mainRoofY(2.68) - 0.12, 2.68],
      0.045,
      0.19
    );
  }

  // 2e. Strongback / Ceiling Chord Binders running E-W through truss webs (prevents lateral buckling!)
  for (const bz of [-6.0, -3.8, -1.6]) {
    pushMember(studBoxes, [3.55, 2.66, bz], [13.15, 2.66, bz], 0.09, 0.045);
  }
  pushMember(studBoxes, [0.25, 0.56 + 2.52, -11.0], [6.35, 0.56 + 2.52, -11.0], 0.09, 0.045);

  // 2f. Galvanized Diagonal Roof Speed-Bracing Straps across Top Chords (<= 30° to ridge per PD26221-11/12)
  pushMember(strapBoxes, [0.25, mainRoofY(-8.0) + 0.01, -8.0], [10.0, mainRoofY(-0.2) + 0.01, -0.2], 0.04, 0.005);
  pushMember(strapBoxes, [10.0, mainRoofY(-8.0) + 0.01, -8.0], [0.25, mainRoofY(-0.2) + 0.01, -0.2], 0.04, 0.005);
  pushMember(strapBoxes, [10.0, mainRoofY(-8.0) + 0.01, -8.0], [19.9, mainRoofY(-0.2) + 0.01, -0.2], 0.04, 0.005);
  pushMember(strapBoxes, [19.9, mainRoofY(-8.0) + 0.01, -8.0], [10.0, mainRoofY(-0.2) + 0.01, -0.2], 0.04, 0.005);
  pushMember(strapBoxes, [0.25, garageRoofY(-14.0) + 0.01, -14.0], [6.30, garageRoofY(-8.2) + 0.01, -8.2], 0.04, 0.005);
  pushMember(strapBoxes, [6.30, garageRoofY(-14.0) + 0.01, -14.0], [0.25, garageRoofY(-8.2) + 0.01, -8.2], 0.04, 0.005);

  // 2g. Roof Battens (70x35 MGP12 @ 900 crs running E-W across top chords)
  for (let z = -7.8; z <= 0.3; z += 0.90) {
    pushMember(studBoxes, [-0.4, mainRoofY(z) + 0.03, z], [20.5, mainRoofY(z) + 0.03, z], 0.035, 0.07);
  }
  for (let z = 0.6; z <= 2.6; z += 0.90) {
    pushMember(studBoxes, [13.0, mainRoofY(z) + 0.03, z], [20.5, mainRoofY(z) + 0.03, z], 0.035, 0.07);
  }
  for (let z = -14.4; z <= -8.4; z += 0.90) {
    pushMember(studBoxes, [-0.4, garageRoofY(z) + 0.03, z], [6.8, garageRoofY(z) + 0.03, z], 0.035, 0.07);
  }

  // Commit all members via InstancedMesh for crisp 60fps performance
  function commitInstanced(list, mat) {
    if (list.length === 0) return;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    const m4 = new THREE.Matrix4();
    list.forEach((b, i) => {
      m4.compose(b.pos, b.quat, b.scale);
      inst.setMatrixAt(i, m4);
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  }

  commitInstanced(studBoxes, matStud);
  commitInstanced(lvlBoxes, matLVL);
  commitInstanced(strapBoxes, matStrap);

  return {
    group,
    setVisible: (v) => {
      group.visible = v;
    },
  };
}
