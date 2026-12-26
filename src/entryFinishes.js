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

  const paint = finish(new THREE.MeshStandardMaterial({ color: 0xe3dacd, roughness: 0.68 }));
  const recess = new THREE.MeshStandardMaterial({ color: 0x776858, roughness: 0.85 });
  const zc = -5.62, back = 13.205;

  // As drawn (PD26221-05/-16): the screen beside the door up to the 2700 ceiling, the bench under the mirror.
  // Finished floor is at y=.06. Preserve the original seat height and footprint.
  const drawn = Array.from({ length: 9 }, (_, i) => {
    const slat = part('Entry oak batten', [0.07, height, 0.045], [15.16, height / 2, -6.12 + i * 0.13], timber);
    grain(slat, i, true);
    return slat;
  });
  drawn.push(
    part('Recessed plinth', [0.515, 0.05, 1.03], [13.4575, 0.085, zc], recess),
    part('Bench carcass', [0.539, 0.318, 1.06], [13.4695, 0.269, zc], paint),
    part('Seat shadow line', [0.535, 0.007, 1.045], [13.4675, 0.4315, zc], recess),
    ...[-5.885, -5.355].map((z) => part('Handleless shoe cabinet', [0.021, 0.318, 0.527], [13.7495, 0.269, z], paint)),
  );
  const seat = part('Entry oak seat', [0.60, 0.05, 1.08], [13.50, 0.46, zc], timber, 0.004);
  grain(seat, 9);
  drawn.push(seat);

  // Owner's open entry: shoe cabinet 1000 high x 360 deep x 1080 under the mirror and wall lamp,
  // handleless push-to-open fronts, oak top.
  const open = [
    part('Shoe cabinet plinth', [0.30, 0.06, 1.03], [back + 0.15, 0.09, zc], recess),
    part('Shoe cabinet carcass', [0.335, 0.90, 1.06], [back + 0.1675, 0.57, zc], paint),
    part('Shoe cabinet shadow gap', [0.325, 0.008, 1.045], [back + 0.1625, 1.024, zc], recess),
  ];
  for (const z of [zc - 0.265, zc + 0.265]) {
    for (const y of [0.3435, 0.7965]) open.push(part('Shoe cabinet front', [0.019, 0.447, 0.524], [back + 0.3445, y, z], paint));
  }
  const top = part('Shoe cabinet oak top', [0.36, 0.032, 1.08], [back + 0.18, 1.044, zc], timber, 0.004);
  grain(top, 9);

  // and a freestanding oak bench on the other side of the door, clear of the open leaf and its lever
  const bx = 15.23, bz = -5.58;
  const benchSeat = part('Entry oak bench seat', [0.36, 0.04, 1.00], [bx, 0.49, bz], timber, 0.005);
  grain(benchSeat, 4);
  open.push(top, benchSeat);
  for (const [size, y, z] of [[[0.33, 0.41, 0.036], 0.265, bz - 0.44], [[0.33, 0.41, 0.036], 0.265, bz + 0.44], [[0.05, 0.07, 0.85], 0.40, bz]]) {
    const m = part('Entry oak bench frame', size, [bx, y, z], timber);
    grain(m, 6);
    open.push(m);
  }
  return { drawn, open };
}
