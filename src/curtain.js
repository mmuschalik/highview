import * as THREE from 'three';

function linen() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f2ea';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 128; i += 2) {
    ctx.fillStyle = `rgba(120,104,84,${0.04 + rnd() * 0.10})`;
    ctx.fillRect(i, 0, 1, 128);
    ctx.fillStyle = `rgba(120,104,84,${0.03 + rnd() * 0.08})`;
    ctx.fillRect(0, i, 128, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** One S-fold panel hanging from `top` to `bottom`, spanning x0..x1 with a fold about every `pitch`. */
function panel(x0, x1, top, bottom, pitch, seed) {
  const folds = Math.round((x1 - x0) / pitch), nx = folds * 14, ny = 24;
  const cloth = new THREE.PlaneGeometry(1, 1, nx, ny);
  const { position, uv } = cloth.attributes;
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), fall = 1 - uv.getY(i);
    const phase = u * folds * Math.PI * 2;
    // Regular waves at the track, loosening a little towards the hem.
    const loose = fall * (0.35 * Math.sin(u * 9 + seed) + 0.2 * Math.sin(u * 23 - seed));
    const depth = 0.036 + 0.006 * fall * Math.sin(u * 13 + seed);
    position.setXYZ(i,
      x0 + u * (x1 - x0),
      top + (bottom - top) * fall,
      depth * Math.sin(phase + loose));
    uv.setXY(i, u * folds * 1.2, fall * 8);
    // The room is on the -z side: folds towards it catch the light, the valleys behind stay darker.
    shade.fill(0.80 - 0.20 * Math.sin(phase + loose), i * 3, i * 3 + 3);
  }
  cloth.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  cloth.computeVertexNormals();
  return cloth;
}

/**
 * Warm LED strip along the curtain rail, tucked behind a slim ceiling pelmet on the room side (-z).
 * It washes down the cloth and the wall above the window. `level.value` 0..1 sets the brightness.
 */
function addRailLight(group, { x0, x1, ceiling, fabric, pelmetMaterial, wallZ, level }) {
  const length = x1 - x0, mid = (x0 + x1) / 2, warmWhite = new THREE.Color(1.0, 0.70, 0.42);
  const pelmet = new THREE.Mesh(new THREE.BoxGeometry(length, 0.075, 0.014), pelmetMaterial);
  pelmet.position.set(mid, ceiling - 0.0375, -0.105);
  pelmet.castShadow = pelmet.receiveShadow = true;
  pelmet.name = 'Curtain_Pelmet';
  const led = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd29c, emissiveIntensity: 1, roughness: 0.6 });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(length - 0.02, 0.012, 0.008), led);
  strip.position.set(mid, ceiling - 0.020, -0.094);
  strip.name = 'LED_Strip_Curtain';
  group.add(pelmet, strip);

  // Light falling down the cloth, strongest on the folds nearest the strip
  const compile = fabric.onBeforeCompile, key = fabric.customProgramCacheKey();
  fabric.customProgramCacheKey = () => 'railLight|' + key;
  fabric.onBeforeCompile = (shader, renderer) => {
    compile.call(fabric, shader, renderer);
    shader.uniforms.railLevel = level;
    shader.vertexShader = 'varying vec3 clothPos;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n clothPos = position;');
    shader.fragmentShader = 'varying vec3 clothPos;\nuniform float railLevel;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float drop = max(${ceiling.toFixed(3)} - clothPos.y, 0.0);
      float wash = 5.5 * exp(-3.4 * drop) + 0.8 * exp(-1.1 * drop);
      wash *= 0.72 + 0.28 * clamp(-clothPos.z / 0.036, -1.0, 1.0);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.70, 0.42) * railLevel * wash;`);
  };

  // Soft glow on the wall above and beside the window
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(length, 0.40), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { level, tint: { value: warmWhite } },
    vertexShader: 'varying float down; void main() { down = 1.0 - uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying float down; uniform float level; uniform vec3 tint;
      void main() { gl_FragColor = vec4(tint * level * 1.7 * exp(-2.6 * down) * (1.0 - smoothstep(0.55, 1.0, down)), 1.0); }`,
  }));
  glow.position.set(mid, ceiling - 0.20, wallZ);
  glow.name = 'Curtain_Wall_Glow';
  group.add(glow);
  return led;
}

/** Ceiling-hung S-fold curtains, drawn open: a slim track from x0 to x1, and one panel per [from, to]. */
export function addCeilingCurtain(parent, { name, x0, x1, z, ceiling, floor, panels, warm, trackMaterial, light }) {
  const group = new THREE.Group();
  group.name = name;
  group.position.z = z;
  const track = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.016, 0.03), trackMaterial);
  track.position.set((x0 + x1) / 2, ceiling - 0.008, 0);
  group.add(track);
  const fabric = warm(new THREE.MeshStandardMaterial({
    map: linen(), color: 0xfffaf0, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.4,
  }));
  panels.forEach(([a, b], i) => {
    const cloth = new THREE.Mesh(panel(a, b, ceiling - 0.018, floor + 0.012, 0.10, i * 2.3 + 1), fabric);
    cloth.castShadow = cloth.receiveShadow = true;
    group.add(cloth);
  });
  if (light) {
    const level = { value: 0.55 };
    const led = addRailLight(group, { x0, x1, ceiling, fabric, level, ...light });
    light.onMoodChange?.((mood) => {
      level.value = mood === 'dusk' ? 0.9 : mood === 'golden' ? 0.55 : 0.16;
      led.emissiveIntensity = 0.5 + level.value * 1.9;
    });
  }
  parent.add(group);
  return group;
}
