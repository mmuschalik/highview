import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export function addEntryJoinery(group, oak, height, finish = m => m) {
  const timber = oak.clone();
  timber.roughness = 0.57;
  timber.metalness = 0;
  timber.emissiveIntensity = 0;
  // Deepen the entry oak without changing the shared furniture texture.
  timber.color.setHex(0xc6ac92);
  const source = oak.map.image;
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = source.width;
  grainCanvas.height = source.height;
  const ctx = grainCanvas.getContext('2d');
  ctx.filter = 'contrast(125%) brightness(93%)';
  ctx.drawImage(source, 0, 0);
  timber.map = new THREE.CanvasTexture(grainCanvas);
  timber.map.colorSpace = THREE.SRGBColorSpace;
  timber.map.repeat.copy(oak.map.repeat);
  timber.map.wrapS = timber.map.wrapT = THREE.RepeatWrapping;
  timber.map.anisotropy = oak.map.anisotropy;
  timber.bumpScale = 0.011;

  function part(name, size, center, material, radius = 0.002) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 1, radius), material);
    mesh.name = name;
    mesh.position.set(...center);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  // Sample individual strips along the oak grain, avoiding the board end joints.
  function grain(mesh, row, vertical) {
    const { position, uv } = mesh.geometry.attributes;
    const width = vertical ? 0.07 : 0.60;
    for (let i = 0; i < position.count; i++) {
      const along = vertical ? position.getY(i) / height : position.getZ(i) / 1.08;
      const across = (position.getX(i) + (vertical ? position.getZ(i) : 0)) / width;
      const split = 0.18 + (row * 0.37) % 0.68;
      const start = split < 0.5 ? split : 0;
      const span = Math.max(split, 1 - split);
      uv.setXY(i, (start + span * (0.5 + along * 0.96)) / 5,
        (1 - (row + 0.5 + across * (vertical ? 0.24 : 0.94)) / 10) / 3);
    }
  }

  for (let i = 0; i < 9; i++) {
    const slat = part('Entry oak batten', [0.07, height, 0.045],
      [15.16, height / 2, -6.12 + i * 0.13], timber);
    grain(slat, i, true);
  }

  const paint = finish(new THREE.MeshStandardMaterial({ color: 0xe3dacd, roughness: 0.68 }));
  const recess = new THREE.MeshStandardMaterial({ color: 0x776858, roughness: 0.85 });
  // Finished floor is at y=.06. Preserve the original seat height and footprint.
  part('Recessed plinth', [0.515, 0.05, 1.03], [13.4575, 0.085, -5.62], recess);
  part('Bench carcass', [0.539, 0.318, 1.06], [13.4695, 0.269, -5.62], paint);
  part('Seat shadow line', [0.535, 0.007, 1.045], [13.4675, 0.4315, -5.62], recess);
  for (const z of [-5.885, -5.355]) {
    part('Handleless shoe cabinet', [0.021, 0.318, 0.527], [13.7495, 0.269, z], paint);
  }
  const seat = part('Entry oak seat', [0.60, 0.05, 1.08], [13.50, 0.46, -5.62], timber, 0.004);
  grain(seat, 9, false);
}
