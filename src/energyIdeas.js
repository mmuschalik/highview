import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mainRoofY } from './terrain.js';

/**
 * EV charger, solar, battery and switchboard, for discussion with the electrician.
 * Not on the plans: sizes are typical and positions indicative. Hidden until switched on.
 */
export function buildEnergyIdeas(house) {
  const FLOOR = 0.60;   // garage slab surface
  const WALL = -13.91;  // inside face of the garage NW wall
  const garage = new THREE.Group();
  garage.name = 'Energy_Ideas';
  const solar = new THREE.Group();
  solar.name = 'Energy_Ideas_Solar';
  garage.visible = solar.visible = false;
  house.add(garage);
  house.userData.roofGroup.add(solar); // so No Roof hides the panels too

  const white = new THREE.MeshStandardMaterial({ color: 0xe9ebea, roughness: 0.42 });
  const grey = new THREE.MeshStandardMaterial({ color: 0xa9adae, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d2023, roughness: 0.5 });
  const cable = new THREE.MeshStandardMaterial({ color: 0x767c80, roughness: 0.6 });
  const monument = new THREE.MeshStandardMaterial({ color: 0x43484c, roughness: 0.5 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe8b923, roughness: 0.6 });
  const led = new THREE.MeshStandardMaterial({ color: 0x57d98a, emissive: 0x2fbf6a, emissiveIntensity: 1.4 });

  const add = (geo, mat, x, y, z, parent = garage) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const unit = (w, h, d, mat, x, y, z, r = 0.03) => add(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z);

  // Signs are flat meshes, not sprites, so they also appear in the headset.
  const sign = (title, detail, x, y, z, turn = 0, width = 0.94) => {
    const c = document.createElement('canvas');
    c.width = 640; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(16,20,26,0.92)';
    g.beginPath(); g.roundRect(4, 4, 632, 152, 22); g.fill();
    g.strokeStyle = '#e89b52'; g.lineWidth = 4; g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#fff';
    g.font = 'bold 50px -apple-system, "Segoe UI", sans-serif';
    g.fillText(title, 320, 70, 600);
    g.fillStyle = '#cfd4d8';
    g.font = '34px -apple-system, "Segoe UI", sans-serif';
    g.fillText(detail, 320, 122, 600);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const m = add(new THREE.PlaneGeometry(width, width / 4), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }), x, y, z);
    m.rotation.y = turn;
    m.castShadow = m.receiveShadow = false;
    return m;
  };

  // Everything sits in the front corner by the roller door, back to back with the switchboard.
  // The battery is no deeper than the door pier, so it takes no parking width.
  const CHARGER = 4.98, STACK = 5.72;

  // --- EV charger ---
  {
    const x = CHARGER, y = FLOOR + 1.38;
    unit(0.22, 0.36, 0.13, white, x, y, WALL + 0.065, 0.04);
    box(0.10, 0.008, 0.004, led, x, y + 0.10, WALL + 0.132);
    // Cable looped on a hook underneath, with the plug holstered beside the charger
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.10, 16).rotateX(Math.PI / 2), dark, x, y - 0.30, WALL + 0.05);
    for (let i = 0; i < 4; i++) {
      const loop = add(new THREE.TorusGeometry(0.17 + i * 0.011, 0.011, 8, 40), cable, x, y - 0.50 - i * 0.012, WALL + 0.03 + i * 0.02);
      loop.scale.y = 1.2;
    }
    const lead = new THREE.CatmullRomCurve3([[x - 0.06, y - 0.17, WALL + 0.07], [x - 0.09, y - 0.26, WALL + 0.07], [x - 0.15, y - 0.38, WALL + 0.06], [x - 0.17, y - 0.50, WALL + 0.05]].map(p => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(lead, 20, 0.011, 8), cable, 0, 0, 0);
    unit(0.055, 0.17, 0.06, dark, x + 0.17, y - 0.02, WALL + 0.05, 0.015);
    sign('EV charger', '7 kW · 32 A own circuit', x, y + 0.29, WALL + 0.045, 0, 0.66);
    // Data point beside the charger
    box(0.075, 0.115, 0.012, white, x - 0.20, y, WALL + 0.006);
    box(0.02, 0.016, 0.004, dark, x - 0.20, y, WALL + 0.013);
  }

  // --- Home battery on the floor, solar inverter directly above ---
  {
    const x = STACK, y = FLOOR + 1.50;
    box(0.80, 0.06, 0.24, dark, x, FLOOR + 0.03, WALL + 0.12);
    unit(0.76, 1.12, 0.22, white, x, FLOOR + 0.62, WALL + 0.115, 0.035);
    box(0.006, 0.42, 0.004, led, x - 0.31, FLOOR + 0.78, WALL + 0.227);
    sign('Home battery', 'about 13 kWh', x + 0.04, FLOOR + 0.80, WALL + 0.232, 0, 0.56);

    unit(0.42, 0.44, 0.19, white, x, y, WALL + 0.095);
    box(0.13, 0.05, 0.004, dark, x, y + 0.10, WALL + 0.192);
    box(0.012, 0.012, 0.004, led, x + 0.11, y + 0.10, WALL + 0.192);
    unit(0.09, 0.14, 0.08, grey, x + 0.29, y, WALL + 0.04, 0.012);
    box(0.03, 0.05, 0.02, yellow, x + 0.29, y, WALL + 0.09);
    sign('Solar inverter', 'about 10 kW', x, y + 0.32, WALL + 0.045, 0, 0.66);
  }

  // --- Conduit linking them, through to the switchboard behind and up to the roof ---
  {
    const y = FLOOR + 2.06, z = WALL + 0.015;
    box(STACK - CHARGER + 0.03, 0.03, 0.03, grey, (STACK + CHARGER) / 2, y, z);
    box(0.03, y - FLOOR - 1.55, 0.03, grey, CHARGER, (y + FLOOR + 1.55) / 2, z);
    box(0.03, 2.36 - 1.70, 0.03, grey, STACK, FLOOR + (2.36 + 1.70) / 2, z);
    sign('Conduit up to solar', 'seal at airtight layer', STACK, FLOOR + 2.21, WALL + 0.045, 0, 0.62);
  }

  // --- Larger switchboard on the outside wall, where sheet 16 marks S.B. ---
  {
    const x = 5.40, y = FLOOR + 1.35, z = -14.13;
    unit(0.62, 0.82, 0.20, monument, x, y, z - 0.10, 0.015);
    box(0.56, 0.76, 0.006, monument, x, y, z - 0.203);
    box(0.16, 0.12, 0.006, dark, x - 0.13, y + 0.22, z - 0.208); // meter window
    box(0.02, 0.09, 0.02, dark, x + 0.23, y, z - 0.213);          // latch
    box(0.045, y - 0.41 - 0.45, 0.045, monument, x, (y - 0.41 + 0.45) / 2, z - 0.03);
    sign('Switchboard', 'spare space: solar, battery, EV', x - 0.12, y + 0.58, z - 0.02, Math.PI, 0.86);
  }

  // --- Solar panels, on both roof slopes ---
  {
    const c = document.createElement('canvas');
    c.width = 384; c.height = 588;
    const g = c.getContext('2d');
    g.fillStyle = '#0c1016'; g.fillRect(0, 0, 384, 588);
    for (let r = 0; r < 18; r++) for (let k = 0; k < 6; k++) {
      g.fillStyle = (r + k) % 2 ? '#121925' : '#141c29';
      g.fillRect(12 + k * 60 + 1, 12 + r * 31 + (r > 8 ? 6 : 0) + 1, 58, 29);
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const face = new THREE.MeshStandardMaterial({ map, roughness: 0.16, metalness: 0.25 });
    const W = 1.134, L = 1.76, GAP = 0.02;
    const geo = new THREE.BoxGeometry(W, 0.035, L);
    const mats = [dark, dark, face, dark, dark, dark];
    // Each array: left edge, distance down the slope from the ridge, columns, rows
    const array = (x0, z0, y0, pitch, dir, cols, start) => {
      const slope = new THREE.Group();
      slope.position.set(0, y0, z0);
      slope.rotation.x = pitch * dir;
      solar.add(slope);
      for (let r = 0; r < 2; r++) {
        const along = dir * (start + L / 2 + r * (L + GAP));
        for (const off of [-0.5, 0.5]) add(new THREE.BoxGeometry(cols * (W + GAP), 0.05, 0.04), grey, x0 + cols * (W + GAP) / 2, 0.05, along + off, slope);
        for (let k = 0; k < cols; k++) add(geo, mats, x0 + W / 2 + k * (W + GAP), 0.10, along, slope);
      }
    };
    const rad = Math.PI / 180;
    array(4.6, -8.25, mainRoofY(-8.25) + 0.22, 10 * rad, 1, 7, 0.75);        // main roof, ESE
    array(0.35, -8.20, 4.63 + 0.24 / Math.cos(13 * rad), 13 * rad, -1, 5, 0.75); // garage roof, WNW
  }

  const planPanel = house.getObjectByName('Switchboard_Panel');
  return {
    get visible() { return garage.visible; },
    setVisible(on) {
      garage.visible = solar.visible = on;
      if (planPanel) planPanel.visible = !on;
    },
  };
}
