import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createTextures } from './textures.js';
import { buildHouse } from './house.js';
import { buildSubfloor } from './subfloor.js';
import { buildFraming } from './framing.js';
import { buildSiteAndGarden } from './siteAndGarden.js';

const statusEl = document.getElementById('status');
const log = (msg) => {
  statusEl.textContent += `\n${msg}`;
  console.log(msg);
};

// Minimal lighting stub so buildHouse / buildSiteAndGarden can register warm lights without a WebGLRenderer
const lightingStub = {
  addWarmLight: () => {},
  onMoodChange: () => {},
};

async function waitForTexturesLoaded(root, timeoutMs = 4000) {
  const start = performance.now();
  while (performance.now() - start < timeoutMs) {
    let pending = 0;
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        for (const key of ['map', 'roughnessMap', 'bumpMap', 'normalMap', 'alphaMap']) {
          const t = m[key];
          if (t && t.image && t.image instanceof HTMLImageElement && !t.image.complete) {
            pending++;
          }
        }
      }
    });
    if (pending === 0) return;
    await new Promise((r) => setTimeout(r, 100));
  }
}

// Expand THREE.InstancedMesh into a Group of regular Meshes (sharing geometry & material)
// because Godot 4's glTF importer does not support EXT_mesh_gpu_instancing.
function expandInstancedMeshes(root) {
  const instanced = [];
  root.traverse((obj) => {
    if (obj.isInstancedMesh) instanced.push(obj);
  });
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  for (const im of instanced) {
    const parent = im.parent;
    if (!parent) continue;
    const grp = new THREE.Group();
    grp.name = im.name || 'InstancedGroup';
    grp.position.copy(im.position);
    grp.rotation.copy(im.rotation);
    grp.scale.copy(im.scale);
    grp.visible = im.visible;

    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, m);
      let mat = im.material;
      if (im.instanceColor && mat && mat.isMeshStandardMaterial) {
        im.getColorAt(i, c);
        mat = mat.clone();
        mat.color.multiply(c);
      }
      const mesh = new THREE.Mesh(im.geometry, mat);
      mesh.applyMatrix4(m);
      mesh.castShadow = im.castShadow;
      mesh.receiveShadow = im.receiveShadow;
      grp.add(mesh);
    }
    parent.add(grp);
    parent.remove(im);
  }
}

// Strip non-mesh helpers (lights, sprites with missing textures, or empty groups) and ensure clean names
function prepareForExport(root, name, texNameMap) {
  root.name = name;
  root.visible = true;
  expandInstancedMeshes(root);
  root.traverse((obj) => {
    if (obj.isLight) {
      obj.visible = false;
    }
    if (obj.isMesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || !m.isMeshStandardMaterial) continue;
        // Preserve explicit pbr_* material names authored in Three.js
        if (m.name && m.name.startsWith('pbr_')) continue;
        if (m.map && texNameMap && texNameMap.has(m.map)) {
          m.name = 'pbr_' + texNameMap.get(m.map);
        } else if (m.map && m.map.image && m.map.image.src && m.map.image.src.includes('northern_blackbutt')) {
          m.name = 'pbr_blackbutt';
        } else if (!m.name) {
          m.name = obj.name || 'Mat';
        }
      }
    }
  });
}

async function exportGroup(exporter, group, filename, uploadBase) {
  log(`Exporting ${filename}...`);
  const glb = await exporter.parseAsync(group, {
    binary: true,
    onlyVisible: false,
    truncateDrawRange: true,
  });
  log(`  -> ${filename}: ${(glb.byteLength / (1024 * 1024)).toFixed(2)} MB`);
  const res = await fetch(`${uploadBase}/upload?name=${encodeURIComponent(filename)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: glb,
  });
  if (!res.ok) {
    throw new Error(`Upload failed for ${filename}: ${res.status}`);
  }
  log(`  -> Uploaded ${filename}`);
}

async function run() {
  const params = new URLSearchParams(window.location.search);
  const uploadBase = params.get('upload') || 'http://127.0.0.1:8765';

  log('Building textures & scene modules...');
  const textures = createTextures();
  const texNameMap = new Map();
  for (const [key, val] of Object.entries(textures)) {
    if (val && val.isTexture) texNameMap.set(val, key);
    else if (val && val.map && val.map.isTexture) texNameMap.set(val.map, key);
  }

  const house = buildHouse(textures, lightingStub);
  const subfloor = buildSubfloor(textures);
  const framing = buildFraming(textures);
  const site = buildSiteAndGarden(textures, lightingStub);

  // Tag subfloor sub-groups clearly for Godot toggles
  subfloor.structureGroup.name = 'Subfloor_Structure';
  subfloor.skirtGroup.name = 'Subfloor_Skirt';
  subfloor.drainageGroup.name = 'Subfloor_Drainage';
  subfloor.labelsGroup.name = 'Subfloor_Labels';
  framing.group.name = 'Timber_Framing';

  // Open doors so Walk-In FPS mode can walk straight through the entry, hallway, rooms & garage!
  if (house.userData.setDoorsOpen) {
    house.userData.setDoorsOpen(true);
  }

  // Wait for async Image textures (northern_blackbutt.jpg)
  await waitForTexturesLoaded(house);
  await new Promise((r) => setTimeout(r, 300));

  prepareForExport(house, 'House_Root', texNameMap);
  prepareForExport(subfloor.group, 'Subfloor_Root', texNameMap);
  prepareForExport(framing.group, 'Framing_Root', texNameMap);
  prepareForExport(site, 'Site_Root', texNameMap);

  const exporter = new GLTFExporter();
  await exportGroup(exporter, house, 'house.glb', uploadBase);
  await exportGroup(exporter, subfloor.group, 'subfloor.glb', uploadBase);
  await exportGroup(exporter, framing.group, 'framing.glb', uploadBase);
  await exportGroup(exporter, site, 'site.glb', uploadBase);

  await fetch(`${uploadBase}/done`, { method: 'POST' });
  log('ALL DONE');
}

run().catch((err) => {
  log(`ERROR: ${err.stack || err.message}`);
});
