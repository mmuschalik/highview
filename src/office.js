import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { wovenMaterial } from './kitchen.js';

const vec = (...p) => new THREE.Vector3(...p);

function place(parent, geometry, material, x, y, z) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  item.castShadow = item.receiveShadow = true;
  parent.add(item);
  return item;
}

function turn(profile) {
  return new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 36);
}

function tube(points, radius) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, radius, 8);
}

function officeChair(parent, oak, rush) {
  const chair = new THREE.Group();
  chair.name = 'Office oak chair';
  chair.position.set(12.30, 0.06, -6.12);
  chair.rotation.y = -0.11;
  parent.add(chair);
  const rails = [];
  for (const side of [-1, 1]) {
    const z = side * 0.20;
    rails.push(tube([vec(-0.235,0,z),vec(-0.187,0.42,z),vec(-0.222,0.80,z)], 0.018));
    rails.push(tube([vec(0.218,0,z),vec(0.195,0.22,z),vec(0.18,0.435,z)], 0.017));
    rails.push(tube([vec(-0.19,0.40,z),vec(0,0.40,z),vec(0.18,0.40,z)], 0.019));
    rails.push(tube([vec(-0.2,0.20,z),vec(0,0.20,z),vec(0.198,0.20,z)], 0.011));
  }
  place(chair, mergeGeometries(rails), oak, 0,0,0);
  rails.forEach(g => g.dispose());
  const back = new RoundedBoxGeometry(0.029,0.13,0.42,5,0.012);
  const pos = back.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const curve = (pos.getZ(i)/0.21) ** 2;
    pos.setX(i, pos.getX(i) + 0.046*curve - 0.1*pos.getY(i));
    pos.setY(i, pos.getY(i) + 0.023*curve);
  }
  back.computeVertexNormals();
  place(chair,back,oak,-0.25,0.708,0);
  place(chair,new RoundedBoxGeometry(0.405,0.052,0.41,2,0.024),rush,0,0.444,0);
}

function trailingPlant(parent, clay) {
  const plant = new THREE.Group();
  plant.position.set(12.93,1.435,-6.61);
  parent.add(plant);
  place(plant,turn([[0,0],[0.06,0],[0.083,0.06],[0.085,0.134],[0.074,0.134],[0.072,0.117],[0,0.117]]),clay,0,0,0);
  const stems = [], leaves = [[], [], []];
  for (let j=0; j<7; j++) {
    const angle = j*2.4, reach = j < 2 ? 0.17 : 0.095;
    const end = vec(j < 2 ? -reach : Math.cos(angle)*reach, j < 2 ? -0.16+j*0.11 : 0.14, Math.sin(angle)*0.17);
    const vine = new THREE.CatmullRomCurve3([vec(0,0.117,0),vec(end.x*0.48,0.21+j%3*0.013,end.z*0.5),
      vec(end.x,0.146,end.z*0.8),end]);
    stems.push(new THREE.TubeGeometry(vine,16,0.0017,5));
    for (let i=1; i<=9; i++) {
      const leaf = new THREE.SphereGeometry(1,9,5);
      leaf.scale(0.019,0.032,0.003);
      leaf.translate(0,0.027,0);
      leaf.rotateZ((i%2 ? -1 : 1)*(0.95+0.12*i));
      leaf.rotateY(i*2.2+angle);
      leaf.translate(...vine.getPoint(i/9).toArray());
      leaves[(j+i)%3].push(leaf);
    }
  }
  [stems,...leaves].forEach((parts,i) => {
    const color = [0x564729,0x566039,0x74804b,0x394b29][i];
    place(plant,mergeGeometries(parts),new THREE.MeshStandardMaterial({color,roughness:0.83}),0,0,0);
    parts.forEach(g => g.dispose());
  });
}

export function furnishOffice(parent, timber, frame, lighting) {
  const office = new THREE.Group();
  office.name = 'Office workspace';
  parent.add(office);
  const oak = timber.clone();
  oak.color.setHex(0xc19a70);
  oak.roughness = 0.55;
  const rush = wovenMaterial(false);
  const clay = new THREE.MeshStandardMaterial({color:0xb8a184,roughness:0.91});
  const box = (w,h,d,x,y,z,mat,r=0.003) =>
    place(office,new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z);

  // Rev04 bench spans the wall between W8 and the hall. Grain follows each board.
  const start = -6.91, end = -5.06, length = end-start, mid = (start+end)/2;
  function board(w,h,d,x,y,z,offset=0) {
    const part = box(w,h,d,x,y,z,oak,0.004);
    const { position, uv } = part.geometry.attributes;
    for (let i=0; i<position.count; i++) {
      uv.setXY(i, 0.50+offset+(position.getX(i)+position.getY(i))*0.92,
        0.5+position.getZ(i)/length);
    }
    return part;
  }
  board(0.60,0.04,length,12.77,0.76,mid).name = 'Office_Bench';
  box(0.56,0.68,0.032,12.78,0.40,start+0.02,oak);
  const dz = end-0.24;
  box(0.49,0.064,0.414,12.81,0.092,dz,frame);
  box(0.54,0.616,0.45,12.79,0.432,dz,oak);
  box(0.009,0.611,0.439,12.516,0.432,dz,frame);
  for (let i=0;i<3;i++) board(0.022,0.199,0.436,12.501,0.228+i*0.204,dz,(i-1)*0.185);

  board(0.26,0.03,length,12.94,1.42,mid);
  const led = new THREE.MeshStandardMaterial({color:0xffedcd,emissive:0xffd29c,emissiveIntensity:1.6});
  box(0.014,0.006,length-0.10,12.86,1.402,mid,led,0.002).name = 'Office shelf diffuser';
  lighting?.onMoodChange?.(m => { led.emissiveIntensity = m==='dusk' ? 2 : m==='golden' ? 1.6 : 0.55; });

  // Local warm wash on the plaster, without light leaking through into the foyer.
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createLinearGradient(0,0,0,96);
  fade.addColorStop(0,'#fff');
  fade.addColorStop(0.28,'rgba(255,255,255,0.54)');
  fade.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,256,96);
  ctx.globalCompositeOperation = 'destination-in';
  const ends = ctx.createLinearGradient(0,0,256,0);
  ends.addColorStop(0,'transparent');
  ends.addColorStop(0.09,'white');
  ends.addColorStop(0.91,'white');
  ends.addColorStop(1,'transparent');
  ctx.fillStyle = ends;
  ctx.fillRect(0,0,256,96);
  const wash = new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(canvas), color:0xffbd72, transparent:true,
    depthWrite:false, blending:THREE.AdditiveBlending, opacity:0.68,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(length,0.62), wash);
  glow.position.set(13.059,1.095,mid);
  glow.rotation.y = -Math.PI/2;
  office.add(glow);
  lighting?.onMoodChange?.(m => { wash.opacity = m==='dusk' ? 0.78 : m==='golden' ? 0.68 : 0.22; });

  const display = new THREE.MeshStandardMaterial({color:0x161819,roughness:0.27,metalness:0.24});
  const monitorZ = -6.05;
  box(0.032,0.37,0.62,12.93,1.10,monitorZ,frame,0.009);
  box(0.003,0.349,0.60,12.913,1.101,monitorZ,display,0.001);
  box(0.024,0.154,0.04,12.944,0.857,monitorZ,frame);
  box(0.16,0.009,0.20,12.925,0.7845,monitorZ,frame);
  const keys = new THREE.MeshStandardMaterial({color:0xc4bdb0,roughness:0.58});
  box(0.14,0.012,0.42,12.655,0.786,monitorZ,keys,0.005);
  box(0.24,0.013,0.32,12.747,0.7865,-5.45,display,0.006);
  officeChair(office,oak,rush);
  trailingPlant(office,clay);
  for (const [z,r,h] of [[-5.34,0.108,0.146],[-5.57,0.087,0.098]]) {
    place(office,turn([[0,0],[r*0.88,0],[r,h*0.2],[r,h],[r-0.009,h],[r-0.009,h-0.012],[0,h-0.012]]),rush,12.94,1.435,z);
  }
  place(office,turn([[0,0],[0.043,0],[0.048,0.084],[0.042,0.084],[0.039,0.008],[0,0.008]]),clay,12.69,0.78,-6.58);
}
