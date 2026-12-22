import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const vec = (...p) => new THREE.Vector3(...p);
const matte = color => new THREE.MeshStandardMaterial({color,roughness:0.85});
const turned = profile => new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),40);

export function fabric() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  let seed = 23;
  const random = () => (seed = (seed*16807)%2147483647)/2147483647;
  for (let x=0;x<256;x+=2) {
    const thread = 25*random();
    for (let y=0;y<256;y+=2) {
      const v = Math.floor(181+thread+48*random());
      ctx.fillStyle = 'rgb('+v+','+v+','+v+')';
      ctx.fillRect(x,y,2,2);
    }
  }
  for (let y=0;y<256;y+=4) {
    ctx.fillStyle = 'rgba(255,254,250,0.28)';
    ctx.fillRect(0,y,256,1);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.repeat.set(2,2);
  return color => new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:0.002,color,roughness:0.97});
}

function throwOverBack(parent, material) {
  // Cross-section follows the seat cushion, its rounded crest and the rear of the sofa.
  const path = new THREE.CatmullRomCurve3([
    [0,0.498,-4.62],[0,0.538,-4.435],[0,0.68,-4.407],[0,0.945,-4.37],[0,0.987,-4.26],
    [0,0.965,-4.16],[0,0.871,-3.991],[0,0.79,-3.937],[0,0.36,-3.94]
  ].map(p=>vec(...p)));
  const cloth = new THREE.PlaneGeometry(1,1,80,60);
  const {position,uv} = cloth.attributes;
  const fringe = [];
  for (let i=0;i<position.count;i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const p = path.getPointAt(v);
    const folds = 0.009*Math.sin(34*u+v)+0.005*Math.sin(76*u-2*v)+0.003*Math.sin(123*u+4*v);
    const x = 17.53+(u-0.5)*(0.48+0.06*v)+0.025*Math.sin(4*v);
    const y = p.y + folds*Math.min(1, v*7) + 0.045*(u-0.5)*v;
    const z = p.z+folds*(2*v-1);
    position.setXYZ(i,x,y,z);
    if (v===1) fringe.push(x,y,z,x+folds*0.2,y-0.055-folds*0.4,z+0.004);
  }
  cloth.computeVertexNormals();
  material.side = THREE.DoubleSide;
  const blanket = new THREE.Mesh(cloth,material);
  blanket.castShadow = blanket.receiveShadow = true;
  parent.add(blanket);
  const ends = new THREE.BufferGeometry();
  ends.setAttribute('position',new THREE.Float32BufferAttribute(fringe,3));
  parent.add(new THREE.LineSegments(ends,new THREE.LineBasicMaterial({color:0xb29676})));
}

export function sofaFinishes(group, finish = m => m) {
  const weave = fabric();
  const linen = color => finish(weave(color));
  const oatmeal = linen(0xe2d2bd);
  const seat = linen(0xefe1cc);
  function pillow(w,h,d,x,y,z,material,tilt,turn,roll) {
    const shape = new RoundedBoxGeometry(w,h,d,7,Math.min(d*0.46,0.09));
    const p = shape.attributes.position;
    for(let i=0;i<p.count;i++) {
      const u = 2*p.getX(i)/w, v = 2*p.getY(i)/h;
      const puff = (1-u*u)*(1-v*v);
      p.setXYZ(i,p.getX(i),p.getY(i)-0.013*(1-u*u),p.getZ(i)*(1+0.33*puff));
    }
    shape.computeVertexNormals();
    const item = new THREE.Mesh(shape,material);
    item.rotation.set(tilt,turn,roll,'YXZ');
    item.position.set(x,y,z);
    item.castShadow = item.receiveShadow = true;
    group.add(item);
  }
  for (let i=0;i<3;i++) pillow(0.717,0.46,0.16,17.46+i*0.718,0.723,-4.267,seat,0.21,0,0.01*(i-1));
  pillow(0.49,0.46,0.17,19.13,0.718,-4.87,oatmeal,0.23,Math.PI/2,-0.06);
  pillow(0.41,0.42,0.16,19.02,0.719,-4.53,linen(0xb2794b),0.29,0.88,0.19);
  pillow(0.39,0.36,0.14,18.80,0.668,-4.52,linen(0xc7ae8a),0.22,0.3,-0.17);
  throwOverBack(group,linen(0xc6a785));
  return {oatmeal,seat};
}

// Soft reflected light on the plaster without casting light through the outside wall.
export function palkaWash(group,lighting) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  for (let i=0;i<256;i++) {
    const y = Math.abs(i-128)/128;
    const spread = 45+75*y;
    const g = ctx.createLinearGradient(128-spread,0,128+spread,0);
    for (const [u,a] of [[0,0],[0.25,0.61],[0.5,1],[0.75,0.61],[1,0]]) {
      g.addColorStop(u,'rgba(255,185,99,'+a*(1-y)**3+')');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0,i,256,1);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const wash = new THREE.MeshBasicMaterial({map,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false});
  lighting.onMoodChange(mood=>{wash.opacity = mood==='midday'?0.12:mood==='dusk'?1:0.68;});
  for (const x of [16.20,18.91]) {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.84,1.54),wash);
    glow.position.set(x,2.75,-6.451);
    group.add(glow);
  }
}

function foliage(group,x,y,z,size,flowering) {
  const stems = [], leaves = [[],[],[]];
  let seed = flowering?32:123;
  const random = () => (seed=seed*16807%2147483647)/2147483647;
  function branch(start,end,r) {
    const middle = start.clone().lerp(end,0.48).add(vec(random()*0.05-0.025,0.03,0));
    const curve = new THREE.CatmullRomCurve3([start,middle,end]);
    stems.push(new THREE.TubeGeometry(curve,6,r,5));
    return curve;
  }
  const trunk = branch(vec(0,0,0),vec(-0.033,0.91,0.02),0.011);
  for (let i=0;i<13;i++) {
    const a = 2.4*i, t = i/13;
    const start = trunk.getPoint(0.18+t*0.8);
    const reach = 0.36-0.21*t;
    const end = vec(Math.cos(a)*reach,start.y+0.24+0.23*random(),Math.sin(a)*reach*0.56);
    const limb = branch(start,end,0.005);
    for (let k=0;k<5;k++) {
      const root = limb.getPoint(0.28+k*0.17);
      const az = a+(k%2?1:-1)*(0.55+random());
      const tip = root.clone().add(vec(0.11*Math.cos(az),0.07+0.09*random(),0.065*Math.sin(az)));
      const twig = branch(root,tip,0.002);
      for (let j=0;j<7;j++) {
        const p = twig.getPoint(0.12+j*0.145);
        const flower = flowering && j===6;
        const leaf = new THREE.SphereGeometry(1,7,4);
        if (flower) leaf.scale(0.034,0.034,0.034);
        else leaf.scale(0.014,0.025+0.019*random(),0.003).translate(0,0.037,0)
          .rotateZ((j%2?1:-1)*(0.45+1.65*random())).rotateY(az+random()*4);
        leaves[flower?2:Math.floor(random()*2)].push(leaf.translate(...p.toArray()));
      }
    }
  }
  function batch(parts,color) {
    if (!parts.length) return;
    const item = new THREE.Mesh(mergeGeometries(parts),matte(color));
    item.position.set(x,y,z);
    item.scale.setScalar(size);
    item.castShadow = item.receiveShadow = true;
    group.add(item);
    parts.forEach(g=>g.dispose());
  }
  batch(stems,0x69503b);
  batch(leaves[0],0x53603a);
  batch(leaves[1],0x808653);
  batch(leaves[2],0xe0b87b);
}

export function mediaWall(group,wood) {
  function place(geometry,mat,x,y,z) {
    const m = new THREE.Mesh(geometry,mat);
    m.position.set(x,y,z);
    m.receiveShadow = m.castShadow = true;
    group.add(m);
    return m;
  }
  const oak = wood.clone();
  oak.color.setHex(0xc0986c);
  const dark = matte(0x493527);
  // Console under W9. Recessed feet and fine reveals between the oak fronts.
  for(const x of [16.77,18.33]) place(new THREE.BoxGeometry(0.05,0.1,0.32),oak,x,0.11,-6.24);
  place(new RoundedBoxGeometry(1.85,0.34,0.4,2,0.006),oak,17.55,0.33,-6.25);
  place(new THREE.BoxGeometry(1.82,0.31,0.008),dark,17.55,0.33,-6.048);
  for(let i=0;i<4;i++) {
    const door = new RoundedBoxGeometry(0.45,0.307,0.018,2,0.003);
    const {position,uv} = door.attributes;
    for(let j=0;j<position.count;j++) uv.setXY(j,0.5+position.getY(j)*2,(i+0.5+position.getX(j)/0.45)/4);
    place(door,oak,17.55+(i-1.5)*0.455,0.33,-6.036);
  }
  const clay = matte(0xc2a480);
  place(turned([[0,0],[0.135,0],[0.17,0.046],[0.18,0.19],[0.16,0.32],[0.145,0.32],[0.14,0.29],[0,0.29]]),clay,16.19,0.06,-6.13);
  place(new THREE.CircleGeometry(0.14,36).rotateX(-Math.PI/2),dark,16.19,0.352,-6.13);
  foliage(group,16.19,0.35,-6.13,1.03,false);
  place(turned([[0,0],[0.066,0],[0.107,0.04],[0.114,0.113],[0.093,0.16],[0.038,0.203],[0.033,0.228],[0.024,0.228],[0.023,0.215]]),matte(0xe2cdad),18.335,0.50,-6.23);
  foliage(group,18.335,0.72,-6.23,0.27,true);
  place(turned([[0,0],[0.048,0],[0.105,0.046],[0.11,0.073],[0.104,0.073],[0.094,0.05],[0,0.012]]),oak,16.86,0.5,-6.21);
}
