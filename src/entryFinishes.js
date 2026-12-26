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
  function grain(mesh, row, vertical = false) {
    const { position, uv } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const along = vertical ? position.getY(i) / height : position.getZ(i) / 1.08;
      const across = vertical ? (position.getX(i) + position.getZ(i)) / 0.07 : position.getX(i) / 0.60;
      const split = 0.18 + (row * 0.37) % 0.68;
      const start = split < 0.5 ? split : 0;
      const span = Math.max(split, 1 - split);
      uv.setXY(i, (start + span * (0.5 + along * 0.96)) / 5,
        (1 - (row + 0.5 + across * (vertical ? 0.24 : 0.94)) / 10) / 3);
    }
  }

  // Original floor-to-2700 screen beside the door, hidden until the Entry Screen button shows it
  const screen = Array.from({ length: 9 }, (_, i) => {
    const slat = part('Entry oak batten', [0.07, height, 0.045], [15.16, height / 2, -6.12 + i * 0.13], timber);
    grain(slat, i, true);
    slat.visible = false;
    return slat;
  });

  const paint = finish(new THREE.MeshStandardMaterial({ color: 0xe3dacd, roughness: 0.68 }));
  const recess = new THREE.MeshStandardMaterial({ color: 0x776858, roughness: 0.85 });
  // Finished floor is at y=.06. Shoe cabinet 1000 high x 360 deep x 1080 against the west wall,
  // under the mirror and wall lamp (owner); handleless push-to-open fronts, oak top.
  const zc = -5.62, back = 13.205;
  part('Shoe cabinet plinth', [0.30, 0.06, 1.03], [back + 0.15, 0.09, zc], recess);
  part('Shoe cabinet carcass', [0.335, 0.90, 1.06], [back + 0.1675, 0.57, zc], paint);
  part('Shoe cabinet shadow gap', [0.325, 0.008, 1.045], [back + 0.1625, 1.024, zc], recess);
  for (const z of [zc - 0.265, zc + 0.265]) {
    for (const y of [0.3435, 0.7965]) part('Shoe cabinet front', [0.019, 0.447, 0.524], [back + 0.3445, y, z], paint);
  }
  const top = part('Shoe cabinet oak top', [0.36, 0.032, 1.08], [back + 0.18, 1.044, zc], timber, 0.004);
  grain(top, 9);

  // Freestanding oak bench on the other side of the door, clear of the open leaf and its lever
  const bx = 15.23, bz = -5.58;
  const seat = part('Entry oak bench seat', [0.36, 0.04, 1.00], [bx, 0.49, bz], timber, 0.005);
  grain(seat, 4);
  const bench = [seat];
  for (const z of [bz - 0.44, bz + 0.44]) bench.push(part('Entry oak bench leg', [0.33, 0.41, 0.036], [bx, 0.265, z], timber));
  bench.push(part('Entry oak bench rail', [0.05, 0.07, 0.85], [bx, 0.40, bz], timber));
  bench.slice(1).forEach((m) => grain(m, 6));
  return { screen, bench };
}
