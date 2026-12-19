import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';

/**
 * Rich Golden-Hour Tasmanian Sky + PMREM + crisp 4096px shadows + warm 2700K interior & landscape glow.
 */
export function setupLighting(scene, renderer) {
  const sky = new Sky();
  sky.scale.setScalar(1000);
  scene.add(sky);

  const sunDir = new THREE.Vector3();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const sunLight = new THREE.DirectionalLight(0xffc37c, 3.6);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(4096, 4096);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 130;
  const d = 24;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.00018;
  sunLight.shadow.normalBias = 0.015;
  sunLight.shadow.radius = 2.2;
  sunLight.target.position.set(11, 0, -2);
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x7aaae4, 0x6b5338, 0.52);
  scene.add(hemiLight);

  scene.fog = new THREE.FogExp2(0xd8c6ad, 0.0022);

  const warmLights = [];
  const moodListeners = [];
  const onMoodChange = (fn) => { moodListeners.push(fn); };

  function addWarmLight(pos, intensity, distance, color = 0xff9430) {
    const l = new THREE.PointLight(color, intensity, distance, 1.85);
    l.position.set(pos[0], pos[1], pos[2]);
    scene.add(l);
    warmLights.push({ light: l, baseIntensity: intensity });
    return l;
  }

  // Rich 2700K warm amber interior & architectural accent lighting (warm glow visible in every window!)
  addWarmLight([14.41, 3.95, -7.15], 3.2, 7.2, 0xff9230); // Entry porch soffit warm amber downlight
  addWarmLight([17.3, 2.25, -2.2], 5.5, 10.5, 0xff9634);  // Dining interior warm golden glow
  addWarmLight([17.5, 2.30, -4.8], 4.8, 10.0, 0xff922e);  // Living interior warm golden glow
  addWarmLight([14.8, 2.15, -1.8], 3.6, 8.5, 0xff9a3a);   // Kitchen interior glow
  addWarmLight([11.0, 1.95, -1.6], 3.4, 7.5, 0xff9a3a);   // Utility/W1 warm interior glow!
  addWarmLight([7.8, 1.95, -1.8], 2.8, 7.0, 0xff9a3a);    // Bed 3 warm interior glow
  addWarmLight([4.8, 1.95, -1.8], 2.8, 7.0, 0xff9a3a);    // Bed 2 warm interior glow
  addWarmLight([17.4, 2.75, 1.25], 2.6, 6.8, 0xff9a3c);   // Covered deck eaves downlight (single centred)

  let currentEnvRT = null;

  function applyMood(mood = 'golden') {
    const uniforms = sky.material.uniforms;
    let elevation = 12.2;
    let azimuth = 56;
    let warmMult = 1.0;

    if (mood === 'golden') {
      // Warm peach-gold sunset horizon transitioning to crisp pale Tasmanian blue overhead
      uniforms['turbidity'].value = 4.6;
      uniforms['rayleigh'].value = 2.8;
      uniforms['mieCoefficient'].value = 0.0045;
      uniforms['mieDirectionalG'].value = 0.82;
      elevation = 12.2;
      azimuth = 56;
      sunLight.color.setHex(0xffd6a2);
      sunLight.intensity = 3.6;
      hemiLight.color.setHex(0x7aaae4);
      hemiLight.groundColor.setHex(0x6e563a);
      hemiLight.intensity = 0.52;
      scene.fog.color.setHex(0xd8c6ad);
      scene.fog.density = 0.0022;
      renderer.toneMappingExposure = 0.96;
      warmMult = 1.0;
    } else if (mood === 'dusk') {
      uniforms['turbidity'].value = 6.5;
      uniforms['rayleigh'].value = 3.4;
      uniforms['mieCoefficient'].value = 0.006;
      uniforms['mieDirectionalG'].value = 0.86;
      elevation = 3.5;
      azimuth = 48;
      sunLight.color.setHex(0xff8c48);
      sunLight.intensity = 1.15;
      hemiLight.color.setHex(0x466596);
      hemiLight.groundColor.setHex(0x2b221a);
      hemiLight.intensity = 0.38;
      scene.fog.color.setHex(0x4e556b);
      scene.fog.density = 0.0034;
      renderer.toneMappingExposure = 0.94;
      warmMult = 1.9;
    } else {
      uniforms['turbidity'].value = 2.2;
      uniforms['rayleigh'].value = 1.4;
      uniforms['mieCoefficient'].value = 0.0025;
      uniforms['mieDirectionalG'].value = 0.76;
      elevation = 42.0;
      azimuth = 35;
      sunLight.color.setHex(0xfff4e4);
      sunLight.intensity = 3.2;
      hemiLight.color.setHex(0xa8cef8);
      hemiLight.groundColor.setHex(0x736c58);
      hemiLight.intensity = 0.72;
      scene.fog.color.setHex(0xd6e2ee);
      scene.fog.density = 0.0018;
      renderer.toneMappingExposure = 0.92;
      warmMult = 0.3;
    }

    const phi = THREE.MathUtils.degToRad(90 - elevation);
    const theta = THREE.MathUtils.degToRad(azimuth);
    sunDir.setFromSphericalCoords(1, phi, theta);
    uniforms['sunPosition'].value.copy(sunDir);

    sunLight.position.copy(sunDir).multiplyScalar(65).add(new THREE.Vector3(11, 0, -2));
    renderer.shadowMap.needsUpdate = true;

    for (const item of warmLights) {
      item.light.intensity = item.baseIntensity * warmMult;
    }

    const envScene = new THREE.Scene();
    const envSky = new Sky();
    envSky.scale.setScalar(100);
    for (const key of Object.keys(uniforms)) {
      envSky.material.uniforms[key].value = uniforms[key].value;
    }
    envScene.add(envSky);
    // Warm earth-bounce lower hemisphere & soft golden-hour cloud bands so glass/metal reflections have realistic contrast!
    const envGround = new THREE.Mesh(
      new THREE.CircleGeometry(95, 24),
      new THREE.MeshBasicMaterial({
        color: mood === 'dusk' ? 0x221d18 : 0x5c4f3d,
        side: THREE.DoubleSide,
      })
    );
    envGround.rotation.x = -Math.PI / 2;
    envGround.position.y = -2;
    envScene.add(envGround);

    const cloudCol = mood === 'dusk' ? 0xc87a56 : mood === 'golden' ? 0xffe4c4 : 0xffffff;
    const cloudMat = new THREE.MeshBasicMaterial({
      color: cloudCol,
      transparent: true,
      opacity: mood === 'dusk' ? 0.35 : 0.42,
      side: THREE.DoubleSide,
    });
    for (let c = 0; c < 10; c++) {
      const ang = (c / 10) * Math.PI * 2 + 0.35;
      const puff = new THREE.Mesh(new THREE.CircleGeometry(14 + (c % 3) * 6, 12), cloudMat);
      puff.position.set(Math.cos(ang) * 68, 22 + (c % 4) * 8, Math.sin(ang) * 68);
      puff.lookAt(0, 0, 0);
      puff.scale.set(2.4, 0.55, 1.0);
      envScene.add(puff);
    }

    if (currentEnvRT) currentEnvRT.dispose();
    currentEnvRT = pmrem.fromScene(envScene, 0.03);
    scene.environment = currentEnvRT.texture;
    scene.environmentIntensity = mood === 'dusk' ? 0.49 : 0.73;
    for (const fn of moodListeners) fn(mood);
  }

  applyMood('golden');
  return { applyMood, addWarmLight, warmLights, onMoodChange };
}

// Illustrative distant terrain outside the surveyed site. No shadow or reflection passes.
export function addDistantHills(scene, lighting) {
  const layers = [];
  for (let layer = 0; layer < 3; layer++) {
    const positions = [], colors = [], indices = [];
    const radius = 100 + layer * 58;
    const segments = 1536;
    const base = new THREE.Color([0x73806a, 0x758687, 0x96a4ae][layer]);
    for (let i = 0; i <= segments; i++) {
      const angle = i * Math.PI * 2 / segments;
      const a = angle + layer * 2.14;
      const slope = 0.052 + 0.045 * layer + Math.sin(5*a)*0.032 +
        Math.sin(11*a)*0.014 + Math.cos(27*a)*0.006 + Math.sin(143*a)*0.002;
      for (let j = 0; j <= 4; j++) {
        const r = radius - j * 8;
        const y = j === 4 ? -32 : radius * slope - j * (4 + layer*2 + Math.sin(9*a));
        positions.push(11+r*Math.cos(angle), y, -2+r*Math.sin(angle));
        const tone = 0.96 - 0.1*j + 0.12*Math.sin(15*a+j) + 0.045*Math.cos(231*a);
        colors.push(...base.clone().multiplyScalar(tone).toArray());
        if (i && j) {
          const k = i*5+j;
          indices.push(k-6,k-5,k,k-6,k,k-1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    const mat = new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
    const ridge = new THREE.Mesh(geo,mat);
    ridge.name = 'Distant ridge';
    scene.add(ridge);
    layers.push(mat);
  }
  lighting.onMoodChange(mood => {
    for (const material of layers) material.color.setHex(mood === 'dusk' ? 0x737e94 : 0xffffff);
  });
}
