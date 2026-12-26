import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { createTextures } from './textures.js';
import { setupLighting } from './lighting.js';
import { addLandscape } from './landscape.js';
import { buildHouse } from './house.js';
import { buildSubfloor } from './subfloor.js';
import { buildFraming } from './framing.js';
import { buildSiteAndGarden } from './siteAndGarden.js';
import { buildEnergyIdeas } from './energyIdeas.js';
import { gardenSeat, seatGround } from './gardenLayout.js';
import { terrainHeight } from './terrain.js';
import { spaPad } from './spaCourt.js';

const container = document.getElementById('app');

const params = new URLSearchParams(window.location.search);
if (params.get('ui') === '0') {
  document.body.classList.add('hide-ui');
}

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: params.get('ui') === '0',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.08, 45000); // far enough for Mt Arthur
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
// Allow looking upward so users can explore under the house & inspect joists/bearers overhead!
controls.maxPolarAngle = Math.PI * 0.92;
controls.minDistance = 0.35;
controls.maxDistance = 85.0;

// Architectural Post-Processing: single-pass Render -> Subtle HDR Bloom -> Film Finish -> AgX Output
// Ambient occlusion runs on every rendered frame so contact shading never pops in or out.
// The canvas `antialias` flag has no effect on offscreen targets, so MSAA is requested here.
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType, samples: 4,
}));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.10,
  0.36,
  1.15
);
composer.addPass(bloomPass);

// Subtle photographic lens vignette + micro film grain (breaks up CG gradient banding)
const filmFinishPass = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.22 },
    uGrain: { value: 0.014 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uGrain;
    varying vec2 vUv;
    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * uVignette * 2.2;
      float grain = (hash12(gl_FragCoord.xy) - 0.5) * uGrain;
      col.rgb = max(vec3(0.0), col.rgb * vig + grain);
      gl_FragColor = col;
    }
  `,
});
composer.addPass(filmFinishPass);
composer.addPass(new OutputPass());

const textures = createTextures();
const lighting = setupLighting(scene, renderer);
const house = buildHouse(textures, lighting);
const energyIdeas = buildEnergyIdeas(house);
// Keep the regular PBR glass in the GLB export. Only the browser needs a live reflection.
function attachMirror(glass, geometry, facing, offset, range = Infinity) {
  const mirror = new Reflector(geometry, {
    textureWidth: 768, textureHeight: 512, multisample: 4, clipBias: 0.001, color: 0xb5b5b5,
  });
  mirror.position.copy(glass.position);
  mirror.position.x += facing * offset;
  mirror.rotation.y = facing * Math.PI / 2;
  const reflect = mirror.onBeforeRender;
  mirror.onBeforeRender = (renderer, scene, view) => {
    // Skip auxiliary cameras and the AO normal pass.
    if (view === camera && !scene.overrideMaterial && view.position.distanceTo(glass.position) < range) reflect.call(mirror, renderer, scene, view);
  };
  glass.parent.add(mirror);
  glass.visible = false;
}
const glass = house.getObjectByName('Entry mirror glass');
const { width: mirrorDepth, height: mirrorHeight, depth: mirrorWidth } = glass.geometry.parameters;
attachMirror(glass, new THREE.PlaneGeometry(mirrorWidth, mirrorHeight), 1, mirrorDepth / 2);
attachMirror(house.getObjectByName('Ensuite_Eclipse_900_Mirror'), new THREE.CircleGeometry(0.45, 80), -1, 0.006);
// It faces the rest of the house, so skip the extra drawing unless the viewer is near the bathroom.
attachMirror(house.getObjectByName('Main_Bath_Round_750_Mirror'), new THREE.CircleGeometry(0.375, 80), 1, 0.006, 5);
attachMirror(house.getObjectByName('PWDR_Mirror'), new THREE.PlaneGeometry(0.49, 0.79), -1, 0.002);
const subfloor = buildSubfloor(textures);
const framing = buildFraming(textures);
const site = buildSiteAndGarden(textures, lighting);
scene.add(house);
scene.add(subfloor.group);
scene.add(framing.group);
scene.add(site);
const landscape = addLandscape(scene, lighting);

// Calibrated Camera Presets (architectural + R26397 subfloor/structural exploration)
const CAMERA_PRESETS = {
  spa: {
    pos: [8.6, 1.45, 1.9],
    target: [4.3, -0.35, 4.8],
    fov: 52,
  },
  garagepower: {
    pos: [4.2, 2.1, -10.4],
    target: [5.0, 1.72, -13.9],
    fov: 46,
  },
  switchboard: {
    pos: [6.6, 2.1, -16.6],
    target: [5.4, 1.9, -14.1],
    fov: 50,
  },
  solar: {
    pos: [23.5, 14.5, 9.5],
    target: [7.5, 3.6, -6.5],
    fov: 42,
  },
  solarrear: {
    pos: [12.5, 12.5, -25],
    target: [4.0, 3.2, -10.5],
    fov: 42,
  },
  frontwindows: {
    pos: [27.2, 1.9, -0.4],
    target: [20.0, 1.75, -3.5],
    fov: 46,
  },
  entry: {
    pos: [27.8, 1.78, -10.4],
    target: [16.5, 1.70, -6.2],
    fov: 40,
  },
  bath: {
    pos: [6.40, 1.53, -6.19],
    target: [4.96, 1.32, -5.77],
    fov: 68,
  },
  master: {
    pos: [3.25, 1.50, -1.55],
    target: [0.40, 0.72, -2.05],
    fov: 66,
  },
  bed3: {
    pos: [9.49, 1.43, -2.0825],
    target: [7.39, 0.83, -2.0825],
    fov: 65,
  },
  ensuite: {
    pos: [0.69, 1.29, -3.91],
    target: [1.14, 0.57, -7.65],
    fov: 72,
  },
  office: {
    pos: [9.70, 1.16, -6.48],
    target: [13.07, 0.94, -6.48],
    fov: 55,
  },
  entry16: {
    pos: [14.40, 1.50, -6.22],
    target: [14.39, 1.24, -3.00],
    fov: 72,
  },
  hall: {
    pos: [12.98, 1.52, -4.50],
    target: [5.15, 1.44, -4.50],
    fov: 68,
  },
  powder: {
    pos: [7.91, 1.23, -5.065],
    target: [9.22, 0.95, -6.32],
    fov: 92,
  },
  pantry: {
    pos: [12.81, 1.51, -0.32],
    target: [12.09, 1.07, -3.2],
    fov: 74,
  },
  living: {
    pos: [16.61, 1.73, -0.52],
    target: [17.36, 1.08, -5.45],
    fov: 68,
  },
  dining: {
    pos: [17.27, 1.41, -5.45],
    target: [17.26, 1.22, -0.22],
    fov: 53,
  },
  cooktop: {
    pos: [16.99, 1.53, -2.02],
    target: [13.21, 1.32, -2.02],
    fov: 46,
  },
  kitchen: {
    pos: [13.97, 1.49, -1.83],
    target: [18.45, 0.93, -1.88],
    fov: 55,
  },
  foyer: {
    pos: [14.95, 1.48, -3.10],
    target: [14.20, 1.30, -6.00],
    fov: 68,
  },
  street: {
    pos: [28.0, 3.25, -2.2],
    target: [18.8, 1.55, -3.5],
    fov: 46,
  },
  deck: {
    pos: [9.4, 1.12, 8.4],
    target: [16.4, 1.25, 0.9],
    fov: 42,
  },
  aerial: {
    pos: [35.5, 18.5, 20.5],
    target: [11.5, 0.5, -2.5],
    fov: 40,
  },
  gardenseat: {
    pos: [12.4, 0.75, 7.4],
    target: [8.4, -0.7, 3.6],
    fov: 50,
  },
  backwindows: {
    pos: [12.9, 1.75, 3.0],
    target: [8.3, 1.25, -0.2],
    fov: 62,
  },
  firepit: {
    pos: [4.2, 1.45, 9.8],
    target: [11.5, 0.8, 3.8],
    fov: 44,
  },
  subfloor: {
    // Inside the excavated subfloor cavity looking across SF2 footings, piers, LVL14 bearers/joists & RW1/RW2!
    pos: [16.8, -0.94, -1.15],
    target: [9.4, -0.64, -4.10],
    fov: 56,
  },
  underdeck: {
    // Beneath the rear deck showing SF2 footing, C.I.P., c1 89x3.5 SHS posts, 200 PFC bearer & subfloor access!
    pos: [16.6, -0.84, 4.45],
    target: [15.4, -0.58, -0.40],
    fov: 48,
  },
};

const engPanel = document.getElementById('eng-panel');
const crosshair = document.getElementById('crosshair');
const walkHint = document.getElementById('walk-hint');
const btnWalkIn = document.getElementById('btn-walkin');
const btnNoRoof = document.getElementById('btn-noroof');
const btnSkirt = document.getElementById('btn-skirt');
const btnXray = document.getElementById('btn-xray');
const btnFrame = document.getElementById('btn-frame');
const btnDrainage = document.getElementById('btn-drainage');
const btnLabels = document.getElementById('btn-labels');

let activeCam = 'entry';
let walkInMode = false;
let walkYaw = Math.PI; // Facing +Z (straight through Entry Door 1 into the house!)
let walkPitch = 0;
let isPointerLocked = false;
let roofHidden = false;
let skirtOpen = false;
let structureOnly = false;
let frameView = false;
let drainageVisible = true;
let labelsVisible = false;

// 175cm person => eye height ~1.63m above whichever floor/surface they are standing on!
const WALK_EYE_HEIGHT = 1.63;
function walkFloorY(x, z) {
  // Garage slab (+0.56m FFL)
  if (x >= 0.0 && x <= 6.48 && z >= -14.13 && z <= -8.04) return 0.56;
  // Internal Stair A (x = 3.59..4.88, z = -8.04..-5.30) stepping smoothly 0.00 -> +0.56
  if (x >= 3.55 && x <= 4.92 && z >= -8.04 && z <= -5.25) {
    if (z <= -6.15) return 0.56;
    const t = Math.max(0, Math.min(1, (-5.25 - z) / 0.90));
    return t * 0.56;
  }
  // Main Lower Floor Plan (0.00m FFL)
  if (x >= 0.0 && x <= 20.0 && z >= -8.04 && z <= 0.0) {
    if (x <= 13.25 || z >= -6.68 || (x <= 15.3 && z >= -6.38)) return 0.0;
  }
  // Recessed Entry Porch & extended approach landing slab (0.00m)
  if (x >= 13.15 && x <= 17.15 && z >= -8.25 && z <= -5.75) return 0.0;
  // Rear Deck (-0.02m)
  if (x >= 13.15 && x <= 20.0 && z >= 0.0 && z <= 2.28) return -0.02;
  // Spa pad outside the master bedroom
  if (x >= spaPad.x0 && x <= spaPad.x1 && z >= spaPad.z0 && z <= spaPad.z1) return spaPad.y;
  // Exterior ground / driveway
  if (site.userData.gardenIdeas.group.visible && Math.hypot(x - gardenSeat.x, z - gardenSeat.z) < gardenSeat.r + 1.6) return seatGround(x, z);
  const h = terrainHeight(x, z);
  return h;
}

let needsRender = true;
function requestRender(updateShadows = false) {
  needsRender = true;
  if (updateShadows) renderer.shadowMap.needsUpdate = true;
}

controls.addEventListener('change', () => requestRender());

function updateEngineeringUI() {
  const isSubfloorMode =
    activeCam === 'subfloor' || activeCam === 'underdeck' || skirtOpen || structureOnly || frameView;
  engPanel.classList.toggle('visible', isSubfloorMode);
  btnWalkIn.classList.toggle('active', walkInMode);
  btnNoRoof.classList.toggle('active', roofHidden);
  btnSkirt.classList.toggle('active', skirtOpen);
  btnXray.classList.toggle('active', structureOnly);
  btnFrame.classList.toggle('active', frameView);
  btnDrainage.classList.toggle('active', drainageVisible);
  btnLabels.classList.toggle('active', labelsVisible);

  house.visible = !structureOnly && !frameView;
  if (house.userData.roofGroup) {
    house.userData.roofGroup.visible = !roofHidden;
  }
  if (house.userData.setDoorsOpen) {
    house.userData.setDoorsOpen(walkInMode, activeCam);
  }
  framing.setVisible(frameView);
  subfloor.setSkirtVisible(!skirtOpen && !structureOnly && !frameView);
  subfloor.setDrainageVisible(drainageVisible);
  subfloor.setLabelsVisible(labelsVisible);
  subfloor.setInspectionLight(isSubfloorMode ? 2.8 : 0.75);

  controls.enabled = !walkInMode;
  controls.minDistance = walkInMode ? 0.12 : 0.35;
  crosshair.classList.toggle('visible', walkInMode && isPointerLocked);
  walkHint.classList.toggle('visible', walkInMode);
  if (walkInMode) {
    walkHint.textContent = isPointerLocked
      ? 'Walk-In (175cm) · Move mouse to look · WASD walk · Shift faster · Esc for cursor'
      : 'Walk-In (175cm) · Click anywhere to lock mouse & look around · WASD walk';
  } else if (document.pointerLockElement === renderer.domElement) {
    document.exitPointerLock();
  }
  requestRender(true);
}

let animFrom = null;
let animTo = null;
let animT = 1;

function setCameraPreset(name, instant = false) {
  const p = CAMERA_PRESETS[name] || CAMERA_PRESETS.entry;
  activeCam = name;
  walkInMode = false;
  document.querySelectorAll('[data-cam]').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === name);
  });

  // Automatically enable labels when entering subfloor view if user hasn't explicitly toggled them
  updateEngineeringUI();

  if (instant) {
    camera.position.set(...p.pos);
    controls.target.set(...p.target);
    camera.fov = p.fov;
    camera.updateProjectionMatrix();
    controls.update();
    animT = 1;
    requestRender();
    return;
  }

  animFrom = {
    pos: camera.position.clone(),
    target: controls.target.clone(),
    fov: camera.fov,
  };
  animTo = {
    pos: new THREE.Vector3(...p.pos),
    target: new THREE.Vector3(...p.target),
    fov: p.fov,
  };
  animT = 0;
}

document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => setCameraPreset(btn.dataset.cam, false));
});

btnWalkIn.addEventListener('click', () => {
  walkInMode = !walkInMode;
  if (walkInMode) {
    structureOnly = false;
    frameView = false;
    roofHidden = false;
    document.querySelectorAll('[data-cam]').forEach((b) => b.classList.remove('active'));
    // Place 175cm person right outside open Front Entry Door 1 looking straight inside (+Z)
    animT = 1;
    camera.position.set(14.0, WALK_EYE_HEIGHT, -6.95);
    camera.fov = 64;
    camera.updateProjectionMatrix();
    walkYaw = Math.PI; // -Z forward rotated PI => +Z straight through Door 1!
    walkPitch = -0.04;
    camera.rotation.order = 'YXZ';
    camera.rotation.set(walkPitch, walkYaw, 0);
    // Request game-style mouse look immediately on click!
    renderer.domElement.requestPointerLock?.();
  } else {
    // Sync OrbitControls target cleanly ahead of camera when exiting Walk-In
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    controls.target.copy(camera.position).addScaledVector(fwd, 3.0);
    camera.fov = 42;
    camera.updateProjectionMatrix();
  }
  updateEngineeringUI();
});

// Game-style Pointer Lock mouse look (no click-hold needed in Walk-In mode!)
renderer.domElement.addEventListener('click', () => {
  if (walkInMode && document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock?.();
  }
});

document.addEventListener('pointerlockchange', () => {
  isPointerLocked = document.pointerLockElement === renderer.domElement;
  updateEngineeringUI();
});

window.addEventListener('mousemove', (e) => {
  if (!walkInMode || !isPointerLocked) return;
  const sens = 0.0022;
  walkYaw -= e.movementX * sens;
  walkPitch = Math.max(-1.42, Math.min(1.42, walkPitch - e.movementY * sens));
  camera.rotation.order = 'YXZ';
  camera.rotation.set(walkPitch, walkYaw, 0);
  requestRender();
});

btnNoRoof.addEventListener('click', () => {
  roofHidden = !roofHidden;
  if (roofHidden) {
    structureOnly = false;
    frameView = false;
    // Glide up to a crisp dollhouse overview so you can look straight into all the rooms!
    if (camera.position.y < 8.0) {
      animFrom = {
        pos: camera.position.clone(),
        target: controls.target.clone(),
        fov: camera.fov,
      };
      animTo = {
        pos: new THREE.Vector3(22.5, 16.5, 11.5),
        target: new THREE.Vector3(10.0, 0.8, -5.0),
        fov: 42,
      };
      animT = 0;
    }
  }
  updateEngineeringUI();
});

btnSkirt.addEventListener('click', () => {
  skirtOpen = !skirtOpen;
  updateEngineeringUI();
});

btnXray.addEventListener('click', () => {
  structureOnly = !structureOnly;
  if (structureOnly) frameView = false;
  if (structureOnly && activeCam !== 'subfloor' && activeCam !== 'underdeck') {
    animFrom = {
      pos: camera.position.clone(),
      target: controls.target.clone(),
      fov: camera.fov,
    };
    animTo = {
      pos: new THREE.Vector3(24.5, 6.2, 8.8),
      target: new THREE.Vector3(10.0, -0.4, -4.2),
      fov: 44,
    };
    animT = 0;
  }
  updateEngineeringUI();
});

btnFrame.addEventListener('click', () => {
  frameView = !frameView;
  if (frameView) structureOnly = false;
  if (frameView && activeCam !== 'subfloor' && activeCam !== 'underdeck') {
    animFrom = {
      pos: camera.position.clone(),
      target: controls.target.clone(),
      fov: camera.fov,
    };
    animTo = {
      pos: new THREE.Vector3(26.5, 8.2, 10.5),
      target: new THREE.Vector3(10.0, 1.4, -4.2),
      fov: 44,
    };
    animT = 0;
  }
  updateEngineeringUI();
});

btnDrainage.addEventListener('click', () => {
  drainageVisible = !drainageVisible;
  updateEngineeringUI();
});

btnLabels.addEventListener('click', () => {
  labelsVisible = !labelsVisible;
  updateEngineeringUI();
});

document.querySelectorAll('[data-mood]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mood = btn.dataset.mood;
    document.querySelectorAll('[data-mood]').forEach((b) => {
      b.classList.toggle('active', b.dataset.mood === mood);
    });
    lighting.applyMood(mood);
    bloomPass.strength = mood === 'dusk' ? 0.24 : mood === 'golden' ? 0.11 : 0.04;
    requestRender(true);
  });
});

let vr; // set only on headsets
const btnGarden = document.getElementById('btn-garden');
function showGardenIdeas(on) {
  if (on === site.userData.gardenIdeas.group.visible) return;
  site.userData.gardenIdeas.setVisible(on);
  btnGarden.classList.toggle('active', on);
  vr?.rebuild();
  requestRender(true);
}
btnGarden.addEventListener('click', () => showGardenIdeas(!site.userData.gardenIdeas.group.visible));
document.querySelector('[data-cam="gardenseat"]').addEventListener('click', () => showGardenIdeas(true));

const btnEnergy = document.getElementById('btn-energy');
function showEnergyIdeas(on) {
  if (on === energyIdeas.visible) return;
  energyIdeas.setVisible(on);
  btnEnergy.classList.toggle('active', on);
  vr?.rebuild();
  requestRender(true);
}
btnEnergy.addEventListener('click', () => showEnergyIdeas(!energyIdeas.visible));
document.querySelectorAll('#group-energy [data-cam]').forEach((b) => b.addEventListener('click', () => showEnergyIdeas(true)));

const btnWindows = document.getElementById('btn-windows');
const swingButtons = [...document.querySelectorAll('[data-swing]')];
function openWindows(on, swing = []) {
  const { windows } = house.userData;
  if (on === windows.open && swing.join() === windows.swing.join()) return;
  windows.setOpen(on, swing);
  btnWindows.classList.toggle('active', on);
  for (const b of swingButtons) b.classList.toggle('active', windows.swing.includes(b.dataset.swing));
  vr?.rebuild();
  requestRender(true);
}
btnWindows.addEventListener('click', () => openWindows(!house.userData.windows.open));
for (const b of swingButtons) b.addEventListener('click', () => {
  const { swing } = house.userData.windows, id = b.dataset.swing;
  openWindows(true, swing.includes(id) ? swing.filter((w) => w !== id) : [...swing, id]);
});

function showSeason(season) {
  lighting.setSeason(season);
  site.userData.gardenIdeas.setSeason(season);
  vr?.rebuild();
  document.querySelectorAll('[data-season]').forEach((b) => b.classList.toggle('active', b.dataset.season === season));
  // Golden and Dusk ignore the season, so move to Midday where the difference shows.
  const mood = document.querySelector('[data-mood].active')?.dataset.mood;
  document.querySelector(`[data-mood="${mood === 'morning' ? 'morning' : 'midday'}"]`).click();
}
document.querySelectorAll('[data-season]').forEach((b) => b.addEventListener('click', () => showSeason(b.dataset.season)));

// =========================================================
// FREE-ROAM KEYBOARD EXPLORATION (WASD / ARROWS + Q / E)
// Lets users walk/crawl smoothly anywhere under the house!
// =========================================================
const keys = new Set();
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'q', 'e', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    keys.add(k);
    // Cancel camera preset tween if user starts manually walking
    animT = 1;
  }
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.key.toLowerCase());
});

const moveForward = new THREE.Vector3();
const moveRight = new THREE.Vector3();
const moveDelta = new THREE.Vector3();

function applyKeyboardWalk(dt) {
  if (keys.size === 0 && !walkInMode) return;

  // Realistic human walking speed in Walk-In mode (2.4 m/s, Shift 4.2 m/s), precision in subfloor, faster outside
  const insideSubfloor = !walkInMode && camera.position.y < 0.0;
  const walkSpeed = keys.has('shift') ? 4.2 : 2.4;
  const speed = (walkInMode ? walkSpeed : insideSubfloor ? 2.6 : 6.5) * dt;

  camera.getWorldDirection(moveForward);
  moveForward.y = 0;
  if (moveForward.lengthSq() > 1e-6) moveForward.normalize();
  moveRight.crossVectors(moveForward, camera.up).normalize();

  moveDelta.set(0, 0, 0);
  if (keys.has('w') || keys.has('arrowup')) moveDelta.addScaledVector(moveForward, speed);
  if (keys.has('s') || keys.has('arrowdown')) moveDelta.addScaledVector(moveForward, -speed);
  if (keys.has('d') || keys.has('arrowright')) moveDelta.addScaledVector(moveRight, speed);
  if (keys.has('a') || keys.has('arrowleft')) moveDelta.addScaledVector(moveRight, -speed);
  if (!walkInMode) {
    if (keys.has('e')) moveDelta.y += speed * 0.7;
    if (keys.has('q')) moveDelta.y -= speed * 0.7;
  }

  if (moveDelta.lengthSq() > 0) {
    camera.position.add(moveDelta);
    if (!walkInMode) controls.target.add(moveDelta);
  }

  // In Walk-In mode (175cm person), keep eye height smoothly locked at floorY + 1.63m across rooms, Stair A, Garage, Deck & Yard!
  if (walkInMode) {
    const targetEyeY = walkFloorY(camera.position.x, camera.position.z) + WALK_EYE_HEIGHT;
    const dy = targetEyeY - camera.position.y;
    if (Math.abs(dy) > 1e-4) {
      camera.position.y += dy * Math.min(1, dt * 10);
      requestRender();
    }
    camera.rotation.order = 'YXZ';
    camera.rotation.set(walkPitch, walkYaw, 0);
  }
  if (moveDelta.lengthSq() > 0) requestRender();
}

// Bottom bar: one group of buttons open at a time.
function openGroup(name) {
  document.querySelectorAll('.controls-bar .group').forEach(g => g.classList.toggle('open', g.id === `group-${name}`));
  document.querySelectorAll('[data-group]').forEach(b => b.classList.toggle('active', b.dataset.group === name));
}
document.querySelectorAll('[data-group]').forEach(b => b.addEventListener('click', () => openGroup(b.dataset.group)));

const initCam = params.get('cam') || 'entry';
const initMood = params.get('mood') || 'golden';
if (params.get('skirt') === 'open') skirtOpen = true;
if (params.get('structure') === '1') structureOnly = true;
// Entry previews: ?screen=0 leaves out the oak screen, ?entry=open also the 2700 ceiling so the rake runs to the door
{
  const open = params.get('entry') === 'open';
  const hide = [];
  if (open || params.get('screen') === '0') hide.push('Entry oak batten');
  if (open) hide.push('Entry low ceiling');
  if (hide.length) house.traverse((o) => { if (hide.includes(o.name)) o.visible = false; });
}
if (params.get('labels') === '1') labelsVisible = true;

if (initMood !== 'golden') {
  lighting.applyMood(initMood);
  document.querySelectorAll('[data-mood]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mood === initMood);
  });
}
if (params.get('energy') === '1' || document.querySelector(`#group-energy [data-cam="${initCam}"]`)) showEnergyIdeas(true);
if (params.get('windows') === '1') openWindows(true, params.get('swing')?.split(','));
if (params.get('garden') === '1' || initCam === 'gardenseat') showGardenIdeas(true);
if (document.querySelector(`[data-season="${params.get('season')}"]`)) showSeason(params.get('season'));
setCameraPreset(initCam, true);
openGroup(document.querySelector(`[data-cam="${initCam}"]`)?.closest('.group')?.id.slice(6) ?? 'outside');

window.__HIGHVIEW = {
  setCamera: (name) => setCameraPreset(name, true),
  setMood: (mood) => {
    lighting.applyMood(mood);
    requestRender(true);
  },
  setSkirtOpen: (open) => {
    skirtOpen = open;
    updateEngineeringUI();
  },
  setStructureOnly: (only) => {
    structureOnly = only;
    updateEngineeringUI();
  },
  setLabels: (vis) => {
    labelsVisible = vis;
    updateEngineeringUI();
  },
  renderNow: () => {
    renderer.shadowMap.needsUpdate = true;
    renderFrame();
  },
  // Dev aid: place the orbit camera at an arbitrary position/target (used for screenshots).
  setView: (pos, target) => {
    camera.position.set(...pos);
    controls.target.set(...target);
    controls.update();
    requestRender();
  },
};

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  requestRender();
});

function nearInterior() {
  const { x, y, z } = camera.position;
  const living = x > 13.1 && x < 19.8 && z > -6.35 && z < -0.22;
  const bedrooms = x > 0.22 && x < 9.8 && z > -3.95 && z < -0.22;
  const hall = x > 3.59 && x < 13.1 && z > -5.05 && z < -4.0;
  const office = x > 9.4 && x < 13.07 && z > -7.93 && z < -5.05;
  const bath = x > 4.935 && x < 7.505 && z > -7.93 && z < -5.055;
  const ensuite = x > 0.22 && x < 1.73 && z > -7.93 && z < -3.8;
  const pantry = x > 11.535 && x < 13.1 && z > -3.25 && z < -0.22;
  const powder = x > 7.615 && x < 9.355 && z > -7.93 && z < -4.9;
  return house.visible && !roofHidden && (living || bedrooms || hall || office || bath || ensuite || pantry || powder) && y > 0.1 && y < 2.7;
}

const aoPass = new GTAOPass(scene, camera, 512, 512, undefined, { samples: 8 });
aoPass.normalMaterial.side = THREE.DoubleSide; // blinds are single planes seen from both sides
// The normal/depth pass ignores opacity and alpha maps. Leave out glass, leaf cards
// and labels so they do not occlude as solid rectangles, and the surrounding land, which is
// too far away for the sampling radius and would darken evenly.
const sky = scene.getObjectByName('Sky');
const hideNonMeshes = aoPass.overrideVisibility;
aoPass.overrideVisibility = function () {
  hideNonMeshes.call(this);
  landscape.visible = false;
  sky.visible = false;
  scene.traverse((object) => {
    const { material } = object;
    if (object.isSprite || material?.transparent || material?.alphaTest > 0) object.visible = false;
  });
};
composer.insertPass(aoPass, 1);

function renderFrame() {
  // Tight contact shadows indoors, broader occlusion under eaves and around planting outside.
  const interior = nearInterior();
  aoPass.updateGtaoMaterial(interior
    ? { radius: 0.50, thickness: 0.25, scale: 1.5 }
    : { radius: 0.70, thickness: 0.40, scale: 1.2 });
  aoPass.blendIntensity = interior ? 0.80 : 0.70;
  composer.render();
}

const clock = new THREE.Clock();
let lastMinute = -1;
function animate() {
  requestAnimationFrame(animate);
  if (renderer.xr.isPresenting) return; // the headset has its own loop in vr.js
  const minute = Math.floor(Date.now() / 60000);
  if (minute !== lastMinute) {
    lastMinute = minute;
    house.userData.updateDiningClock();
    if (nearInterior()) needsRender = true;
  }
  const dt = Math.min(clock.getDelta(), 0.05);
  if (animT < 1 && animFrom && animTo) {
    animT = Math.min(1, animT + dt * 1.8);
    const ease = 1 - Math.pow(1 - animT, 3);
    camera.position.lerpVectors(animFrom.pos, animTo.pos, ease);
    controls.target.lerpVectors(animFrom.target, animTo.target, ease);
    camera.fov = THREE.MathUtils.lerp(animFrom.fov, animTo.fov, ease);
    camera.updateProjectionMatrix();
    needsRender = true;
  }
  applyKeyboardWalk(dt);
  if (!walkInMode && controls.update()) {
    needsRender = true;
  }
  if (needsRender) {
    renderFrame();
    needsRender = false;
  }
}

animate();

// Headsets only: the button and its code are never added on an ordinary desktop browser.
navigator.xr?.isSessionSupported('immersive-vr').then(async (supported) => {
  if (!supported) return;
  const { addVR } = await import('./vr.js');
  const button = document.createElement('button');
  button.id = 'btn-vr';
  button.textContent = 'Enter VR';
  btnWalkIn.after(button);
  const activeMood = () => document.querySelector('[data-mood].active')?.dataset.mood ?? 'golden';
  let before;
  vr = addVR({
    renderer, scene, landscape, lighting, button,
    floorY: walkFloorY,
    getMood: activeMood,
    setMood: (mood) => document.querySelector(`[data-mood="${mood}"]`).click(),
    prepare: () => {
      if (walkInMode) btnWalkIn.click();
      before = [structureOnly, frameView, roofHidden, skirtOpen, labelsVisible];
      structureOnly = frameView = roofHidden = skirtOpen = labelsVisible = false;
      updateEngineeringUI();
      house.userData.setDoorsOpen(true);
    },
    restore: () => {
      [structureOnly, frameView, roofHidden, skirtOpen, labelsVisible] = before;
      updateEngineeringUI();
    },
  });
}).catch((error) => console.warn('VR check failed:', error));
