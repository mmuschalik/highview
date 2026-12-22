import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { wovenMaterial } from './kitchen.js';

export const shelfHeights = [1.48, 1.90];
export const shelfThickness = 0.035;

export function concealedStripWash(lighting) {
  // Bake the strip falloff onto the plaster to keep the lights local to this room.
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const wash = ctx.createLinearGradient(0,0,0,64);
  wash.addColorStop(0,'#ffd29c');
  wash.addColorStop(0.45,'#ffd29c88');
  wash.addColorStop(1,'#ffd29c00');
  ctx.fillStyle = wash;
  ctx.fillRect(0,0,256,64);
  const ends = ctx.createLinearGradient(0,0,256,0);
  for (const [at,color] of [[0,'transparent'],[0.14,'white'],[0.86,'white'],[1,'transparent']]) ends.addColorStop(at,color);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = ends;
  ctx.fillRect(0,0,256,64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const light = new THREE.MeshBasicMaterial({map, transparent:true, opacity:0.38,
    blending:THREE.AdditiveBlending, depthWrite:false});
  lighting?.onMoodChange(mood => {
    light.opacity = mood === 'dusk' ? 0.62 : mood === 'golden' ? 0.38 : 0.16;
  });
  return light;
}

export function furnishPantry(parent, oak, light) {
  const pantry = new THREE.Group();
  pantry.name = 'Pantry shelves and storage';
  pantry.position.set(11.535,0,-2.25);
  parent.add(pantry);
  const place = (geometry, material, x, y, z) => {
    const item = new THREE.Mesh(geometry, material);
    item.position.set(x,y,z);
    item.castShadow = item.receiveShadow = true;
    pantry.add(item);
    return item;
  };
  const turned = profile => new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)),32);
  const ceramic = new THREE.MeshStandardMaterial({color:0xd7bf9e,roughness:0.71});
  const brass = new THREE.MeshStandardMaterial({color:0xc79b60,roughness:0.42,metalness:0.68});
  place(new THREE.CylinderGeometry(0.009,0.009,0.022,16).rotateZ(Math.PI/2),brass,0.58,0.823,0.42);
  place(new THREE.SphereGeometry(0.017,24,16).scale(0.55,1,1),brass,0.596,0.823,0.42);

  for (const y of shelfHeights) {
    const board = new THREE.BoxGeometry(0.36,shelfThickness,2);
    const {position,uv,normal} = board.attributes;
    for (let i=0;i<position.count;i++) {
      const across = Math.abs(normal.getY(i)) > 0.5 ? position.getX(i) : position.getY(i);
      const along = Math.abs(normal.getZ(i)) > 0.5 ? position.getX(i) : position.getZ(i);
      uv.setXY(i,0.5+across*2,0.5+along/2);
    }
    place(board,oak,0.18,y,0);
    const h = y === shelfHeights[0] ? 0.52 : 0.38;
    const glow = place(new THREE.PlaneGeometry(2,h).rotateY(Math.PI/2),light,0.002,y-shelfThickness/2-h/2,0);
    glow.castShadow = glow.receiveShadow = false;
  }

  const [lower,upper] = shelfHeights.map(y => y+shelfThickness/2);
  const basket = wovenMaterial(false);
  basket.map.repeat.set(4,1);
  place(turned([[0,0],[0.12,0],[0.149,0.14],[0.15,0.155],[0.14,0.155],[0.11,0.012],[0,0.012]]),basket,0.18,upper,0.43);
  const bowl = turned([[0,0],[0.053,0],[0.078,0.018],[0.098,0.061],[0.092,0.063],[0.073,0.025],[0,0.012]]);
  for (let i=0;i<3;i++) place(bowl,ceramic,0.2,lower+i*0.029,0.25);

  const glass = new THREE.MeshStandardMaterial({color:0xfff5de,roughness:0.15,transparent:true,opacity:0.34,side:THREE.DoubleSide,depthWrite:false});
  const lid = new THREE.CylinderGeometry(0.068,0.068,0.018,32);
  const grain = document.createElement('canvas');
  grain.width = 256;
  grain.height = 128;
  const grainCtx = grain.getContext('2d');
  grainCtx.fillStyle = '#9f9079';
  grainCtx.fillRect(0,0,256,128);
  let seed = 15;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i=0;i<2600;i++) {
    grainCtx.beginPath();
    grainCtx.ellipse(random()*256,random()*128,3,1.5,random()*Math.PI,0,Math.PI*2);
    grainCtx.fillStyle = ['#fff7e8','#dfd4bc','#c4ac92'][i%3];
    grainCtx.fill();
  }
  const grainMap = new THREE.CanvasTexture(grain);
  grainMap.colorSpace = THREE.SRGBColorSpace;
  function jar(x,y,z,h,color) {
    const shell = turned([[0,0],[0.06,0],[0.065,0.009],[0.065,h-0.02],[0.058,h],[0,h]]);
    place(shell,glass,x,y,z).castShadow = false;
    place(new THREE.CylinderGeometry(0.059,0.059,h*0.72,32),new THREE.MeshStandardMaterial({color,map:grainMap,roughness:0.95}),x,y+0.006+h*0.36,z);
    place(lid,oak,x,y+h+0.009,z);
  }
  jar(0.2,upper,-0.17,0.25,0xb38a53);
  jar(0.26,upper,-0.4,0.19,0xe0c695);
  jar(0.36,0.94,-0.78,0.22,0xe0bc88);
  jar(0.17,0.94,-0.59,0.16,0x845032);

  // Keep the trailing stems behind the benchtop edge and clear of the outlets.
  place(turned([[0,0],[0.059,0],[0.078,0.12],[0,0.12]]),ceramic,0.26,lower,-0.49);
  const foliage = [];
  for (let i=0;i<5;i++) {
    const angle = (i-2)*0.85;
    const reach = 0.145+0.02*Math.cos(i*4);
    const point = (r,y) => new THREE.Vector3(r*Math.cos(angle),y,r*Math.sin(angle));
    const curve = new THREE.CatmullRomCurve3([point(0,0),point(0.055,0.067),point(reach,0.02),point(reach+0.015,i===2?-0.25:-0.062)]);
    foliage.push(new THREE.TubeGeometry(curve,16,0.0016,5));
    for (let j=1;j<=9;j++) {
      const p = curve.getPointAt(j/9);
      const side = j%2 ? 1 : -1;
      foliage.push(new THREE.SphereGeometry(1,8,6).scale(0.016,0.004,0.025)
        .rotateX(side*0.56).translate(0,0,side*0.018).rotateY(-angle).translate(...p.toArray()));
    }
  }
  place(mergeGeometries(foliage),new THREE.MeshStandardMaterial({color:0x66703d,roughness:0.86}),0.26,lower+0.116,-0.49);
}
