import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function mesh(parent, geometry, material, x, y, z) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  item.castShadow = item.receiveShadow = true;
  parent.add(item);
  return item;
}

function roundedPath(x, y, w, h, r) {
  const p = new THREE.Shape();
  p.moveTo(x+r, y);
  p.lineTo(x+w-r, y);
  p.absarc(x+w-r, y+r, r, -Math.PI/2, 0);
  p.lineTo(x+w, y+h-r);
  p.absarc(x+w-r, y+h-r, r, 0, Math.PI/2);
  p.lineTo(x+r, y+h);
  p.absarc(x+r, y+h-r, r, Math.PI/2, Math.PI);
  p.lineTo(x, y+r);
  p.absarc(x+r, y+r, r, Math.PI, 1.5*Math.PI);
  return p;
}

export function addPeninsula(parent, stone, steel, oak, zA, zB, sinkZ, stripWash) {
  // Drawn for a stone surface at y 0.94, then lifted to 900mm above the finished floor (y 0.06).
  const group = new THREE.Group();
  group.position.y = 0.02;
  parent.add(group);
  const mid = (zA + zB) / 2, length = zB - zA;
  // Local drawing coordinates are X and -Z. Leave the cabinet hollow under the cutout.
  const slab = roundedPath(-0.468, -length/2+0.002, 0.936, length-0.004, 0.004);
  slab.holes.push(roundedPath(-0.362, mid-sinkZ-0.377, 0.444, 0.754, 0.043));
  const top = new THREE.ExtrudeGeometry(slab, {
    depth: 0.036, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 3, curveSegments: 10,
  });
  top.rotateX(-Math.PI/2);
  // Unwrap one continuous strip across both returns and the top.
  function stonePart(geo, y, z, end) {
    const {position, uv} = geo.attributes;
    for (let i=0; i<position.count; i++) {
      const drop = end ? end * (0.90 - y - position.getY(i)) : 0;
      uv.setXY(i, position.getX(i)+0.5, (z-mid+position.getZ(i)+drop)/4.8+0.5);
    }
    mesh(group, geo, stone, 15.36, y, z);
  }
  stonePart(top, 0.902, mid, 0);
  for (const side of [-1, 1]) {
    stonePart(new RoundedBoxGeometry(0.94,0.86,0.04,2,0.002), 0.47, mid+side*(length/2-0.02), side);
  }
  mesh(group, new THREE.BoxGeometry(0.62,0.50,length-0.08), oak, 15.22,0.41,mid);
  // Kickboard set back 60mm on both long sides, with an LED strip under the cabinet edge on the stool side.
  const run = length - 0.08;
  mesh(group, new THREE.BoxGeometry(0.50,0.12,run), new THREE.MeshStandardMaterial({color:0x2a2c2f,roughness:0.6}), 15.22,0.10,mid);
  const led = new THREE.MeshStandardMaterial({color:0xfff1d6,emissive:0xffd29c,emissiveIntensity:1.2,roughness:0.6});
  {
    const side = 1; // stool side only (owner)
    const strip = mesh(group, new THREE.BoxGeometry(0.012,0.006,run-0.04), led, 15.22+side*0.285,0.157,mid);
    strip.name = 'LED_Strip_Island_Kick';
    strip.castShadow = false;
    // Glow on the kickboard and across the floor, brightest nearest the strip.
    const kickGlow = mesh(group, new THREE.PlaneGeometry(run,0.12).rotateY(side*Math.PI/2), stripWash, 15.22+side*0.252,0.10,mid);
    const floorGlow = mesh(group, new THREE.PlaneGeometry(run,0.50).rotateX(-Math.PI/2).rotateY(side*Math.PI/2), stripWash, 15.22+side*0.505,0.044,mid);
    for (const glow of [kickGlow,floorGlow]) glow.castShadow = glow.receiveShadow = false;
  }
  mesh(group, new THREE.BoxGeometry(0.024,0.24,length-0.08),oak,15.518,0.78,mid);
  for (const side of [-1,1]) mesh(group,new THREE.BoxGeometry(0.60,0.24,0.02),oak,15.21,0.78,mid+side*(length/2-0.05));

  // Rounded stainless bowl, with a rolled transition into its base.
  const bowl = new THREE.ExtrudeGeometry(roundedPath(-0.20,-0.355,0.40,0.71,0.022), {
    depth: 0.175, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 6, curveSegments: 10,
  });
  bowl.rotateX(-Math.PI/2);
  // Remove the upper cap so shadow and occlusion passes see the open basin too.
  const vertices = bowl.attributes.position;
  const indices = [];
  for (let i=0; i<vertices.count; i+=3) {
    if (Math.min(vertices.getY(i),vertices.getY(i+1),vertices.getY(i+2)) < 0.176) {
      indices.push(i, i+1, i+2);
    }
  }
  bowl.setIndex(indices);
  const inner = steel.clone();
  inner.side = THREE.BackSide;
  inner.roughness = 0.36;
  inner.metalness = 0.68;
  mesh(group,bowl,inner,15.22,0.72,sinkZ).name = '750mm undermount sink';
  mesh(group,new THREE.CylinderGeometry(0.046,0.047,0.004,40),steel,15.22,0.702,sinkZ+0.20);
  const dark = new THREE.MeshStandardMaterial({color:0x383737,roughness:0.55});
  mesh(group,new THREE.CylinderGeometry(0.036,0.036,0.002,32),dark,15.22,0.705,sinkZ+0.20);
  mesh(group,new THREE.CylinderGeometry(0.030,0.030,0.003,32),steel,15.22,0.708,sinkZ+0.20);
}

export function wovenMaterial(shade) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = shade ? 'rgba(127,85,40,.26)' : '#926739';
  ctx.fillRect(0,0,256,256);
  for (let i=0;i<32;i++) {
    ctx.fillStyle = ['#c69554','#dbb67b','#e0bb83','#bb894e'][i%4];
    ctx.fillRect(i*8,0,shade?5:7,256);
    for (let j=i%2;j<32;j+=2) {
      ctx.fillStyle = '#e1bd84';
      ctx.fillRect(i*8,j*8,10,shade?2:5);
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(shade?6:2,shade?1:2);
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    map, bumpMap:map, bumpScale:0.001, roughness:0.9, side:THREE.DoubleSide,
    alphaTest: shade ? 0.4 : 0, emissive: shade ? 0x75431c : 0, emissiveIntensity:0.35,
  });
}

function rod(a,b,r1,r2) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const geo = new THREE.CylinderGeometry(r2,r1,start.distanceTo(end),10);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(start).normalize()));
  geo.translate(...start.lerp(end,0.5).toArray());
  return geo;
}

export function furnishDining(group, wood) {
  const pieces = [];
  for (const x of [-1,1]) {
    for (const z of [-1,1]) {
      pieces.push(rod([x*0.204,0,z*0.205],[x*0.174,0.435,z*0.17],0.012,0.020));
    }
    pieces.push(rod([x*0.174,0.42,0.17],[x*0.215,0.74,0.15],0.017,0.016));
    pieces.push(rod([x*0.173,0.40,-0.17],[x*0.173,0.40,0.17],0.018,0.018));
    pieces.push(rod([0,0.43,0.185],[x*0.074,0.774,0.222],0.013,0.012));
  }
  const rail = new THREE.CatmullRomCurve3([[-0.231,0.73,0.08],[-0.19,0.76,0.19],[0,0.78,0.23],[0.19,0.76,0.19],[0.231,0.73,0.08]].map(p=>new THREE.Vector3(...p)));
  pieces.push(new THREE.TubeGeometry(rail,36,0.021,10));
  const frame = mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  const seat = new RoundedBoxGeometry(0.405,0.049,0.41,2,0.023);
  const rush = wovenMaterial(false);
  function chair(x,z,angle) {
    const chair = new THREE.Group();
    chair.name = 'Dining chair';
    mesh(chair,frame,wood,0,0,0);
    mesh(chair,seat,rush,0,0.433,0);
    chair.position.set(x,0.06,z);
    chair.rotation.y = angle;
    group.add(chair);
  }
  // Two along each long side of the 1500 x 900 mm table.
  for (const side of [-1,1]) for (const dz of [-0.33,0.33]) chair(18.45+side*0.56,-2.05+dz,side*Math.PI/2);
}

// D-shaped, gently scooped timber seat: straight edge to the bench (-x), curve to the room (+x).
function stoolSeat() {
  const around = 72, half = 0.212, thick = 0.036;
  // [how far out from the middle, height]: over the top, round the edge and back underneath
  const profile = [[0,0],[0.25,0],[0.5,0],[0.7,0],[0.85,0],[0.94,-0.001],[0.98,-0.004],[0.997,-0.010],[1,-0.017],[0.985,-0.026],[0.95,-0.033],[0.88,-thick],[0,-thick]];
  const position = [], uv = [], index = [];
  profile.forEach(([r,drop],ring) => {
    for (let i=0;i<=around;i++) {
      const a = i/around*Math.PI*2, c = Math.cos(a), s = Math.sin(a);
      const n = c>0 ? 2.15 : 5; // near-ellipse in front, squared-off at the back
      const k = (Math.abs(c)**n+Math.abs(s)**n)**(-1/n);
      const x = r*k*c*(c>0?0.185:0.135), z = r*k*s*half;
      const scoop = ring<9 ? 0.017*(z/half)**2 - 0.011*(1-(x/0.185)**2)*(1-(z/half)**2) : 0.017*(z/half)**2*0.7;
      position.push(x,drop+scoop,z);
      uv.push(0.5+x*2,0.5+z);
      if (ring && i<around) {
        const p = (ring-1)*(around+1)+i, q = p+around+1;
        index.push(p,p+1,q,q,p+1,q+1);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** Counter stools after the owner's kitchen concept: oak seat 650 mm high on a slim black steel frame. */
/** places: [z, turn, x?]. Seats face local -x; `back` adds a low curved backrest behind the sitter. */
export function addBarStools(group, wood, steel, x, places, { seatHeight = 0.65, floor = 0.06, back = false } = {}) {
  const top = seatHeight-0.035, foot = seatHeight-0.44, parts = [];
  const leg = (sx,sz,y) => { // splayed: wider at the floor than under the seat
    const k = 1-y/top;
    return [0.012+sx*(0.082+0.072*k), y, sz*(0.128+0.062*k)];
  };
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
  corners.forEach(([sx,sz],i) => {
    const [tx,tz] = corners[(i+1)%4];
    parts.push(rod(leg(sx,sz,0.004),leg(sx,sz,top),0.0075,0.0075));       // leg
    parts.push(rod(leg(sx,sz,top-0.006),leg(tx,tz,top-0.006),0.006,0.006)); // rail under the seat
    parts.push(rod(leg(sx,sz,foot),leg(tx,tz,foot),0.0065,0.0065));       // footrest ring
    const pad = new THREE.CylinderGeometry(0.0105,0.0105,0.008,12);
    const [px,,pz] = leg(sx,sz,0);
    parts.push(pad.translate(px,0.004,pz));
  });
  let backrest;
  if (back) {
    const h = seatHeight+0.21;
    for (const side of [-1,1]) parts.push(rod([0.094,top,side*0.128],[0.196,h,side*0.135],0.0075,0.0075));
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.145,0,-0.215),new THREE.Vector3(0.245,0,0),new THREE.Vector3(0.145,0,0.215));
    backrest = new THREE.TubeGeometry(curve,32,0.013,12,false);
    const caps = [-0.215,0.215].map(z => new THREE.SphereGeometry(0.013,12,8).translate(0.145,0,z));
    backrest = mergeGeometries([backrest,...caps]).scale(1,3,1).translate(0,h,0);
  }
  const frame = mergeGeometries(parts);
  parts.forEach(g=>g.dispose());
  const seat = stoolSeat();
  places.forEach(([z,turn,ownX]) => {
    const stool = new THREE.Group();
    stool.name = 'Bar stool';
    mesh(stool,frame,steel,0,0,0);
    mesh(stool,seat,wood,0,seatHeight,0);
    if (backrest) mesh(stool,backrest,wood,0,0,0);
    stool.position.set(ownX ?? x,floor,z);
    stool.rotation.y = turn;
    group.add(stool);
  });
}

export function styleKitchen(group) {
  const clay = new THREE.MeshStandardMaterial({color:0xc3af91,roughness:0.84,side:THREE.DoubleSide});
  const bowl = [[0,0],[0.065,0],[0.082,0.012],[0.128,0.04],[0.142,0.077],[0.135,0.079],[0.12,0.047],[0.075,0.02],[0,0.015]];
  const vase = [[0,0],[0.058,0],[0.085,0.05],[0.087,0.104],[0.076,0.143],[0.04,0.19],[0.036,0.223],[0.028,0.223],[0.03,0.19]];
  const vessel = profile => new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),40);
  mesh(group,vessel(bowl),clay,18.45,0.81,-2.05);
  mesh(group,vessel(vase),clay,15.63,0.96,-0.41);
  const stems = [], leaves = [];
  for (let j=0;j<5;j++) {
    const a = j*2.4, h = 0.37+j*0.039;
    const tip = new THREE.Vector3(0.155*Math.cos(a),h,0.12*Math.sin(a));
    const start = new THREE.Vector3(0,0.192,0);
    stems.push(rod(start.toArray(),tip.toArray(),0.0026,0.001));
    for (let i=0;i<8;i++) {
      const p = start.clone().lerp(tip,0.29+i*0.1);
      const leaf = new THREE.SphereGeometry(1,8,5);
      leaf.scale(0.013,0.036,0.002);
      leaf.translate(0,0.032,0);
      leaf.rotateZ((i%2?1:-1)*(0.65+0.08*i));
      leaf.rotateY(a+i*0.35);
      leaf.translate(...p.toArray());
      leaves.push(leaf);
    }
  }
  for (const [parts,color] of [[stems,0x65523c],[leaves,0x687254]]) {
    mesh(group,mergeGeometries(parts),new THREE.MeshStandardMaterial({color,roughness:0.84}),15.63,0.96,-0.41);
    parts.forEach(g=>g.dispose());
  }
}

// W2 ends at 14.66 m and the W1 slider starts at 15.85 m.
export function addDiningClock(parent, oak) {
  const clock = new THREE.Group();
  clock.name = 'Dining wall clock';
  clock.position.set((14.66 + 15.85) / 2, 1.75, -0.221);
  clock.rotation.y = Math.PI;
  parent.add(clock);

  // Rounded lip and recessed dial, with local +Z pointing into the room.
  const profile = [[0.178,0],[0.188,0],[0.19,0.003],[0.19,0.039],
    [0.188,0.042],[0.18,0.042],[0.178,0.04],[0.178,0]];
  const rim = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 96);
  mesh(clock,rim.rotateX(Math.PI/2),oak,0,0,0);
  const ivory = new THREE.MeshStandardMaterial({color:0xfff4df,roughness:0.86});
  const ink = new THREE.MeshStandardMaterial({color:0x302d28,roughness:0.65});
  mesh(clock,new THREE.CircleGeometry(0.179,96),ivory,0,0,0.024);
  const marks = Array.from({length:12}, (_,i) =>
    new THREE.BoxGeometry(0.0035,0.024,0.001).translate(0,0.153,0).rotateZ(i*Math.PI/6));
  mesh(clock,mergeGeometries(marks),ink,0,0,0.025).castShadow = false;
  const hour = mesh(clock,new THREE.BoxGeometry(0.009,0.104,0.002).translate(0,0.052,0),ink,0,0,0.029);
  const minute = mesh(clock,new THREE.BoxGeometry(0.006,0.146,0.002).translate(0,0.073,0),ink,0,0,0.033);
  mesh(clock,new THREE.CircleGeometry(0.009,24),ink,0,0,0.035);
  return () => {
    const now = new Date();
    minute.rotation.z = -now.getMinutes()*Math.PI/30;
    hour.rotation.z = -(now.getHours()%12 + now.getMinutes()/60)*Math.PI/6;
  };
}
