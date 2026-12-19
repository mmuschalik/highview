import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Continuous ceramic profile over the lip and down to the drain.
function vesselBasin() {
  const rings = [
    // half depth, half width, corner radius, height
    [0.133,0.222,0.025,0], [0.139,0.228,0.028,0.005],
    [0.15,0.24,0.032,0.112], [0.148,0.238,0.03,0.116],
    [0.137,0.227,0.024,0.116], [0.134,0.224,0.023,0.112],
    [0.123,0.211,0.03,0.048], [0.114,0.202,0.04,0.036],
    [0.096,0.184,0.05,0.029], [0.021,0.021,0.020,0.018],
  ];
  const vertices = [], indices = [];
  const count = 36;
  rings.forEach(([x,z,r,h],row) => {
    for (let i=0;i<count;i++) {
      const corner = Math.floor(i/9);
      const a = (corner + (i%9)/8)*Math.PI/2;
      vertices.push((corner===0 || corner===3 ? 1 : -1)*(x-r)+r*Math.cos(a),h,
        (corner<2 ? 1 : -1)*(z-r)+r*Math.sin(a));
      if (!row) continue;
      const j = row*count+i, k = row*count+(i+1)%count;
      indices.push(j-count,j,k, j-count,k,k-count);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function powderVanity(parent, oak, ceramic, nickel, stone) {
  function place(geometry,mat,x,y) {
    const item = new THREE.Mesh(geometry,mat);
    item.position.set(x,y,-5.4175);
    item.castShadow = item.receiveShadow = true;
    parent.add(item);
    return item;
  }
  const cabinet = new THREE.BoxGeometry(0.46,0.435,0.7);
  const front = new RoundedBoxGeometry(0.021,0.413,0.694,2,0.003);
  for (const board of [cabinet,front]) {
    const {position,uv} = board.attributes;
    for (let i=0;i<position.count;i++) {
      uv.setXY(i,0.5+position.getY(i)*2,0.5+position.getZ(i));
    }
  }
  place(cabinet,oak,9.115,0.5775);
  place(front,oak,8.875,0.568);
  place(new THREE.BoxGeometry(0.012,0.016,0.693),new THREE.MeshStandardMaterial({color:0x62422b}),8.883,0.785);
  place(new RoundedBoxGeometry(0.494,0.025,0.705,2,0.003),stone,9.098,0.8075);
  place(vesselBasin(),ceramic,9.121,0.82);
  place(new THREE.CylinderGeometry(0.023,0.023,0.006,32),nickel,9.121,0.84);
  place(new RoundedBoxGeometry(0.024,0.82,0.52,2,0.003),oak,9.342,1.55);
  place(new THREE.BoxGeometry(0.004,0.79,0.49),nickel,9.329,1.55).name = 'PWDR_Mirror';
}
