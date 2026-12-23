import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';

// Each lamp only reaches a few metres, but three.js evaluates the full BRDF for every point light
// at every pixel. Skip lamps whose contribution is already zero: same image, much cheaper frames.
{
  const call = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
  const direct = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  const at = chunk.indexOf(direct, chunk.indexOf(call));
  if (chunk.includes(call) && at > 0) {
    THREE.ShaderChunk.lights_fragment_begin =
      `${chunk.slice(0, at)}if ( directLight.visible ) ${chunk.slice(at)}`;
  }
}

const DECLINATION = { summer: 23.44, equinox: 0, winter: -23.44 }; // degrees south

// Sun over Riverside (41.42 S), in the model frame: +X bears 30 deg true, +Z bears 120.
function sunAt(hoursAfterNoon, target, season = 'equinox') {
  const lat = THREE.MathUtils.degToRad(41.42), hour = hoursAfterNoon * Math.PI / 12;
  const dec = THREE.MathUtils.degToRad(DECLINATION[season]);
  const east = -Math.cos(dec) * Math.sin(hour);
  const north = Math.sin(lat) * Math.cos(dec) * Math.cos(hour) - Math.cos(lat) * Math.sin(dec);
  const up = Math.cos(lat) * Math.cos(dec) * Math.cos(hour) + Math.sin(lat) * Math.sin(dec);
  return target.set(east * 0.5 + north * 0.866, up, east * 0.866 - north * 0.5).normalize();
}

/**
 * Rich Golden-Hour Tasmanian Sky + PMREM + crisp 4096px shadows + warm 2700K interior & landscape glow.
 */
export function setupLighting(scene, renderer) {
  const sky = new Sky();
  sky.scale.setScalar(1000);
  sky.name = 'Sky';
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

  function addWarmLight(pos, intensity, distance, color = 0xffc58f) {
    const l = new THREE.PointLight(color, intensity, distance, 1.85);
    l.position.set(pos[0], pos[1], pos[2]);
    scene.add(l);
    warmLights.push({ light: l, baseIntensity: intensity });
    return l;
  }

  // 0xffc58f approximates real 2700K lamps; deeper ambers turn whole rooms orange at dusk.
  // Rich 2700K warm interior & architectural accent lighting (warm glow visible in every window!)
  addWarmLight([17.3, 2.25, -2.2], 3.74, 10.5, 0xffc58f);  // Dining interior warm golden glow
  addWarmLight([17.5, 2.30, -4.8], 3.26, 10.0, 0xffc58f);  // Living interior warm golden glow
  addWarmLight([14.8, 2.15, -1.8], 2.45, 8.5, 0xffc58f);   // Kitchen interior glow
  addWarmLight([11.0, 1.95, -1.6], 2.31, 7.5, 0xffc58f);   // Utility/W1 warm interior glow!
  addWarmLight([7.8, 1.95, -1.8], 1.90, 7.0, 0xffc58f);    // Bed 3 warm interior glow
  addWarmLight([4.8, 1.95, -1.8], 1.90, 7.0, 0xffc58f);    // Bed 2 warm interior glow

  let currentEnvRT = null;
  let season = 'equinox';

  function applyMood(mood = 'golden') {
    const uniforms = sky.material.uniforms;
    let hour = 0; // solar time: midday sun is due north
    let warmMult = 1.0;

    if (mood === 'golden') {
      // Warm peach-gold sunset horizon transitioning to crisp pale Tasmanian blue overhead
      uniforms['turbidity'].value = 4.6;
      uniforms['rayleigh'].value = 2.8;
      uniforms['mieCoefficient'].value = 0.0045;
      uniforms['mieDirectionalG'].value = 0.82;
      hour = 4.8; // low in the west, just clear of the hill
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
      hour = 5.75; // behind the western hill
      sunLight.color.setHex(0xff8c48);
      sunLight.intensity = 0.3; // only the glow of the western sky reaches the house
      hemiLight.color.setHex(0x466596);
      hemiLight.groundColor.setHex(0x2b221a);
      hemiLight.intensity = 0.8;
      scene.fog.color.setHex(0x4e556b);
      scene.fog.density = 0.0034;
      renderer.toneMappingExposure = 0.94;
      warmMult = 1.9;
    } else {
      uniforms['turbidity'].value = 2.2;
      uniforms['rayleigh'].value = 1.4;
      uniforms['mieCoefficient'].value = 0.0025;
      uniforms['mieDirectionalG'].value = 0.76;
      // 9am standard time (10am daylight saving): sun in the north-east.
      if (mood === 'morning') hour = -3.1;
      sunLight.color.setHex(mood === 'morning' ? 0xffecd2 : 0xfff4e4);
      sunLight.intensity = 3.2;
      hemiLight.color.setHex(0xa8cef8);
      hemiLight.groundColor.setHex(0x736c58);
      hemiLight.intensity = 0.72;
      scene.fog.color.setHex(0xd6e2ee);
      scene.fog.density = 0.0018;
      renderer.toneMappingExposure = 0.92;
      warmMult = 0.3;
    }

    // The golden and dusk looks are tuned to the equinox sunset, so only daytime follows the season.
    sunAt(hour, sunDir, mood === 'morning' || mood === 'midday' ? season : 'equinox');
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
    // Lamps and haze behave as in full daylight.
    for (const fn of moodListeners) fn(mood === 'morning' ? 'midday' : mood);
  }

  applyMood('golden');
  return { applyMood, setSeason: (name) => { season = name; }, addWarmLight, warmLights, onMoodChange, sunDir };
}
