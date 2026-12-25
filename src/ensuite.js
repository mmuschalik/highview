import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

function place(parent, geo, mat, x, y, z) {
  const item = new THREE.Mesh(geo, mat);
  item.position.set(x,y,z);
  item.castShadow = item.receiveShadow = true;
  parent.add(item);
  return item;
}

/** Wall-hung vanity `width` long; the basin sits `offset` to the left of the middle (towards -z). */
export function driftVanity(parent, timber, solid, nickel, wallX, zc, width = 0.9, offset = 0.18) {
  const oak = timber.clone();
  oak.color.setHex(0xc69e74);
  oak.roughness = 0.55;
  const front = wallX - 0.46;
  const cabinet = new THREE.Group();
  cabinet.name = 'Drift ' + Math.round(width*1000);
  parent.add(cabinet);
  const box = (w,h,d,x,y,z,mat) => place(cabinet,new RoundedBoxGeometry(w,h,d,2,0.003),mat,x,y,z);
  // Leave clearance inside the carcass for the integrated basin.
  box(0.436,0.255,width-0.01,wallX-0.218,0.5275,zc,oak);
  for (const side of [-1,1]) box(0.436,0.165,0.018,wallX-0.218,0.7375,zc+side*(width/2-0.014),oak);
  const recess = new THREE.MeshStandardMaterial({color:0x564534,roughness:0.8});
  const columns = width>1.2 ? 2 : 1, faceW = (width-0.01-(columns-1)*0.004)/columns;
  for (const y of [0.4,0.61]) {
    for (let c=0;c<columns;c++) {
      const dz = (c-(columns-1)/2)*(faceW+0.004);
      const face = box(0.022,0.196,faceW,front+0.011,y+0.098,zc+dz,oak);
      const {position,uv} = face.geometry.attributes;
      for (let i=0;i<position.count;i++) {
        uv.setXY(i,0.5+y-0.5+position.getY(i)*1.6,0.5+position.getZ(i)+dz);
      }
    }
    box(0.018,0.014,width-0.02,front+0.031,y+0.203,zc,recess);
  }

  // Planar surround and a continuous curved bowl share the same elliptical rim.
  const cx = wallX-0.26, cz = zc-offset;
  const right = width/2+offset, left = width/2-offset;
  const outline = new THREE.Shape();
  outline.moveTo(-0.21,-right);
  outline.lineTo(0.2,-right);
  outline.lineTo(0.2,left);
  outline.lineTo(-0.21,left);
  outline.closePath();
  const opening = new THREE.Path();
  opening.absellipse(0,0,0.14,0.196,0,Math.PI*2,false,0);
  outline.holes.push(opening);
  const counter = new THREE.ExtrudeGeometry(outline,{depth:0.03,bevelEnabled:false,curveSegments:32});
  counter.rotateX(-Math.PI/2);
  // The curved basin replaces the straight extrusion inside the hole.
  const pos = counter.attributes.position, index = [];
  for (let i=0;i<pos.count;i+=3) {
    if (Math.abs(pos.getX(i)) > 0.15 || Math.abs(pos.getZ(i)) > 0.21 ||
        Math.abs(counter.attributes.normal.getY(i)) > 0.99) index.push(i,i+1,i+2);
  }
  counter.setIndex(index);
  place(cabinet,counter,solid,cx,0.82,cz);
  const bowl = new THREE.LatheGeometry([[0,0],[0.037,0.002],[0.076,0.014],[0.109,0.042],
    [0.125,0.073],[0.13,0.11],[0.134,0.122],[0.14,0.125]].map(p=>new THREE.Vector2(...p)),64);
  const sink = place(cabinet,bowl,solid,cx,0.725,cz);
  sink.scale.z = 1.4;
  sink.name = 'Integrated basin';
  place(cabinet,new THREE.CylinderGeometry(0.021,0.022,0.005,32),nickel,cx,0.729,cz);
}

export function ensuiteTextiles(parent) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ad9e87';
  ctx.fillRect(0,0,128,128);
  for (let i=0;i<16;i++) for (let j=0;j<16;j++) {
    ctx.fillStyle = (i+j)%2 ? '#f3ead9' : '#ded1b8';
    ctx.fillRect(8*i,8*j,7,7);
    ctx.fillStyle = '#d0c3ac';
    ctx.fillRect(8*i+1,8*j+1,4,4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4,11);
  texture.anisotropy = 8;
  const linen = new THREE.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:0.002,
    color:0xf4e7d4,roughness:0.98,side:THREE.DoubleSide});
  const towel = new THREE.PlaneGeometry(1,1,56,64);
  const p = towel.attributes.position;
  for(let i=0;i<p.count;i++) {
    const u = p.getX(i), v = p.getY(i);
    const angle = Math.max(-1,Math.min(1,v*16))*Math.PI/2;
    const fall = Math.max(0,Math.abs(v)-1/16);
    const ripple = Math.sin(u*23+v)*0.012+Math.cos(u*42)*0.006;
    p.setXYZ(i,0.303+Math.sin(angle)*(0.019+fall*(0.05+ripple*2)),
      1.08+Math.cos(angle)*0.019-fall*(v>0?1.25:1.05)+ripple*fall,-5.55+u*(0.375+fall*0.08));
  }
  towel.computeVertexNormals();
  place(parent,towel,linen,0,0,0).name = 'Oatmeal hand towel';
  const cotton = linen.clone();
  cotton.color.setHex(0xc6ac8d);
  cotton.map = texture.clone();
  cotton.map.repeat.set(6,9);
  cotton.bumpMap = cotton.map;
  place(parent,new RoundedBoxGeometry(0.55,0.012,0.92,2,0.005),cotton,0.85,0.078,-5.49).name = 'Woven bath mat';
}

export function ceramicWC(parent, ceramic, nickel, name, x, z, rotation) {
  const wc = new THREE.Group();
  wc.name = name;
  wc.position.set(x,0.072,z);
  wc.rotation.y = rotation;
  parent.add(wc);
  const box = (w,h,d,y,z,r,mat=ceramic) =>
    place(wc,new RoundedBoxGeometry(w,h,d,4,r),mat,0,y,z);
  box(0.35,0.77,0.175,0.385,-0.235,0.03);
  box(0.355,0.024,0.178,0.78,-0.235,0.009);
  box(0.077,0.005,0.041,0.794,-0.235,0.002,nickel);
  const body = new THREE.LatheGeometry([[0,0],[0.138,0],[0.146,0.011],[0.149,0.055],
    [0.156,0.22],[0.175,0.34],[0.177,0.375],[0.17,0.386],[0,0.386]]
    .map(p=>new THREE.Vector2(...p)),64);
  place(wc,body,ceramic,0,0,0.055).scale.z = 1.50;
  box(0.292,0.38,0.28,0.19,-0.11,0.038);
  for (const [base,h] of [[0.388,0.022],[0.413,0.019]]) {
    const lid = new THREE.LatheGeometry([[0,0],[0.17,0],[0.177,0.005],[0.177,h-0.005],
      [0.171,h],[0,h]].map(p=>new THREE.Vector2(...p)),64);
    place(wc,lid,ceramic,0,base,0.075).scale.z = 1.38;
  }
}
