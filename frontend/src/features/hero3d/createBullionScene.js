import * as THREE from 'three';
import {
  createBullionBarTextures,
  createCoinEdgeBumpMap,
  createCoinTextures,
  createDiamondFlareTexture,
} from './textures';

/**
 * Builds a real commercial jewellery-photography studio environment
 * (dark velvet room + blazing golden & white vertical softbox strips)
 * so pure metal gold & silver reflect razor-sharp liquid highlights!
 */
function createLuxuryStudioEnvironment(pmrem) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c0906);

  const panels = [
    // Blazing warm white overhead key softbox
    { pos: [0, 8, 2],    rot: [Math.PI / 2, 0, 0],  size: [14, 6],  color: 0xfff8e6, intensity: 4.2 },
    // Tall bright champagne-gold strip on front-right
    { pos: [9, 1, 6],    rot: [0, -Math.PI / 2.6, 0], size: [4.5, 16], color: 0xffe29a, intensity: 4.8 },
    // Crisp cool-white silver rim strip on left
    { pos: [-9, 2, 5],   rot: [0, Math.PI / 2.6, 0],  size: [3.8, 16], color: 0xffffff, intensity: 4.4 },
    // Warm amber back kicker panel
    { pos: [0, 0, -10],  rot: [0, 0, 0],            size: [12, 8],  color: 0xf7be42, intensity: 3.1 },
    // Soft bottom golden bounce card (keeps undersides rich instead of black!)
    { pos: [0, -7, 3],   rot: [-Math.PI / 2, 0, 0], size: [16, 10], color: 0xe6a832, intensity: 2.2 },
    // Secondary crisp specular highlight strip
    { pos: [-4, 5, 9],   rot: [0.3, 0.4, 0],        size: [2.2, 10], color: 0xfffef8, intensity: 5.5 },
    { pos: [5, -2, 8],   rot: [-0.2, -0.5, 0],      size: [2.0, 9],  color: 0xffeab0, intensity: 4.6 },
  ];

  const panelDisposables = [];
  panels.forEach((p) => {
    const geom = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    envScene.add(mesh);
    panelDisposables.push(geom, mat);
  });

  const envTarget = pmrem.fromScene(envScene, 0.025);
  panelDisposables.forEach((d) => d.dispose());
  return envTarget;
}

/**
 * Creates a genuine rounded & beveled 100g minted gold/silver ingot body.
 */
function createIngotBodyGeometry(width, height, depth) {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = width * 0.16;

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.56,
    bevelSize: width * 0.075,
    bevelSegments: 8,
    curveSegments: 24,
  });
  geom.center();
  return geom;
}

function createBullionMesh({ variant, width, height, depth }) {
  const { map, bumpMap, roughnessMap } = createBullionBarTextures(variant);
  const isSilver = variant === 'silver';
  const group = new THREE.Group();

  const bodyGeom = createIngotBodyGeometry(width, height, depth);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: isSilver ? 0xf2f6fa : 0xffca42,
    metalness: 1.0,
    roughness: isSilver ? 0.11 : 0.12,
    clearcoat: 0.48,
    clearcoatRoughness: 0.06,
    envMapIntensity: isSilver ? 1.55 : 1.7,
  });
  group.add(new THREE.Mesh(bodyGeom, bodyMat));

  // Precision inset faceplate with separate mirror-vs-satin roughness map
  const faceGeom = new THREE.PlaneGeometry(width * 0.96, height * 0.96);
  const faceMat = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: 0.042,
    roughnessMap,
    roughness: 0.65, // multiplied by roughnessMap -> satin field ~0.18, mirror text ~0.04!
    metalness: 1.0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.08,
    envMapIntensity: isSilver ? 1.5 : 1.65,
  });

  const faceZ = depth * 1.06 + 0.004;
  const frontFace = new THREE.Mesh(faceGeom, faceMat);
  frontFace.position.z = faceZ;
  group.add(frontFace);

  const backFace = new THREE.Mesh(faceGeom, faceMat);
  backFace.position.z = -faceZ;
  backFace.rotation.y = Math.PI;
  group.add(backFace);

  return {
    group,
    disposables: [bodyGeom, bodyMat, faceGeom, faceMat, map, bumpMap, roughnessMap],
  };
}

function createCoinMesh({ variant, radius, thickness, frontText, backText, subText, edgeBump }) {
  const frontTex = createCoinTextures({ variant, mainText: frontText, subText });
  const backTex = createCoinTextures({ variant, mainText: backText, subText: 'MJ PURE' });
  const isSilver = variant === 'silver';
  const group = new THREE.Group();

  // Machined reeded/milled coin cylinder edge
  const rimGeom = new THREE.CylinderGeometry(radius, radius, thickness, 96, 1, true);
  rimGeom.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: isSilver ? 0xecf1f7 : 0xffcb45,
    metalness: 1.0,
    roughness: 0.16,
    bumpMap: edgeBump,
    bumpScale: 0.038,
    envMapIntensity: 1.75,
  });
  group.add(new THREE.Mesh(rimGeom, rimMat));

  // Raised double torus rim rings (gives unmistakable jewel-grade edge catchlights!)
  const torusGeom = new THREE.TorusGeometry(radius * 0.968, thickness * 0.19, 18, 96);
  const torusMat = new THREE.MeshPhysicalMaterial({
    color: isSilver ? 0xf8fafc : 0xffd562,
    metalness: 1.0,
    roughness: 0.07,
    clearcoat: 0.55,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.85,
  });
  const frontRim = new THREE.Mesh(torusGeom, torusMat);
  frontRim.position.z = thickness * 0.48;
  group.add(frontRim);

  const backRim = new THREE.Mesh(torusGeom, torusMat);
  backRim.position.z = -thickness * 0.48;
  group.add(backRim);

  // Embossed mirror/satin front & back coin faces
  const capGeom = new THREE.CircleGeometry(radius * 0.975, 96);
  const makeCapMat = (tex) =>
    new THREE.MeshPhysicalMaterial({
      map: tex.map,
      bumpMap: tex.bumpMap,
      bumpScale: 0.036,
      roughnessMap: tex.roughnessMap,
      roughness: 0.65,
      metalness: 1.0,
      clearcoat: 0.35,
      clearcoatRoughness: 0.07,
      envMapIntensity: 1.65,
    });

  const frontMat = makeCapMat(frontTex);
  const frontCap = new THREE.Mesh(capGeom, frontMat);
  frontCap.position.z = thickness * 0.5;
  group.add(frontCap);

  const backMat = makeCapMat(backTex);
  const backCap = new THREE.Mesh(capGeom, backMat);
  backCap.position.z = -thickness * 0.5;
  backCap.rotation.y = Math.PI;
  group.add(backCap);

  return {
    group,
    disposables: [
      rimGeom,
      rimMat,
      torusGeom,
      torusMat,
      capGeom,
      frontMat,
      backMat,
      frontTex.map,
      frontTex.bumpMap,
      frontTex.roughnessMap,
      backTex.map,
      backTex.bumpMap,
      backTex.roughnessMap,
    ],
  };
}

export function mountBullionScene(canvas) {
  const container = canvas.parentElement;
  if (!container) return () => {};

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  camera.position.set(0, 0, 12.2);

  // Studio photography softbox HDRI reflection environment
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTarget = createLuxuryStudioEnvironment(pmrem);
  scene.environment = envTarget.texture;

  // Dramatic studio key / silver rim / sweeping catchlight rig
  const keyLight = new THREE.DirectionalLight(0xfff0c2, 2.2);
  keyLight.position.set(6, 8, 10);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffffff, 1.9);
  rimLight.position.set(-7, -2, 7);
  scene.add(rimLight);

  const sweepLight = new THREE.PointLight(0xffebb0, 32, 28);
  sweepLight.position.set(0, 4, 7);
  scene.add(sweepLight);

  const disposables = [];
  const stage = new THREE.Group();
  scene.add(stage);

  // Safe max anisotropy for iPhone / Android GPUs
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy() || 4, 8);
  const applyAniso = (tex) => {
    if (tex) tex.anisotropy = maxAniso;
  };

  // Handle iOS Safari WebGL context loss smoothly (e.g. app switching / screen lock)
  const onContextLost = (e) => {
    e.preventDefault();
    cancelAnimationFrame(rafId);
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);

  const edgeBump = createCoinEdgeBumpMap();
  applyAniso(edgeBump);
  disposables.push(edgeBump);

  const isMobile = () => (container.clientWidth || window.innerWidth) < 640;

  // Hero-framed 100g minted Gold & Silver biscuits gliding top -> bottom
  const barSpecs = [
    { variant: 'gold',   width: 1.72, height: 2.98, depth: 0.28, x: -7.1, startY: 3.6,  z: -0.9, speed: 0.62, spinY: 0.48, spinX: 0.16, tiltZ: -0.18 },
    { variant: 'silver', width: 1.48, height: 2.55, depth: 0.24, x: 7.3,  startY: -0.4, z: -1.4, speed: 0.56, spinY: -0.44, spinX: 0.14, tiltZ: 0.18 },
    { variant: 'gold',   width: 1.12, height: 1.94, depth: 0.18, x: 0.4,  startY: 6.2,  z: -4.2, speed: 0.46, spinY: 0.34, spinX: -0.12, tiltZ: 0.12 },
  ];

  const bars = barSpecs.map((spec, idx) => {
    const built = createBullionMesh(spec);
    built.disposables.forEach((d) => {
      if (d?.isTexture) applyAniso(d);
    });
    disposables.push(...built.disposables);
    built.group.position.set(spec.x, spec.startY, spec.z);
    built.group.rotation.set(0.18 * idx, idx * 0.9, spec.tiltZ);
    stage.add(built.group);
    return { ...spec, mesh: built.group, y: spec.startY, baseX: spec.x, targetX: spec.x };
  });

  // Machined reeded-edge 24K Gold & 999 Silver coins tumbling & gleaming
  const coinSpecs = [
    { variant: 'gold',   radius: 0.82, thickness: 0.135, frontText: '24K', backText: 'श्री', subText: '999.9 GOLD', x: -3.8, startY: 2.4,  z: 0.9,  speed: 0.78, spinY: 1.42, spinX: 0.36 },
    { variant: 'silver', radius: 0.74, thickness: 0.12,  frontText: '999', backText: 'MJ',   subText: 'SILVER',     x: 4.5,  startY: 5.1,  z: -0.2, speed: 0.7,  spinY: -1.55, spinX: 0.32 },
    { variant: 'gold',   radius: 0.62, thickness: 0.105, frontText: '22K', backText: 'श्री', subText: '916 HUID',   x: -1.2, startY: -2.2, z: -1.8, speed: 0.72, spinY: 1.28, spinX: -0.34 },
  ];

  const coins = coinSpecs.map((spec, idx) => {
    const built = createCoinMesh({ ...spec, edgeBump });
    built.disposables.forEach((d) => {
      if (d?.isTexture) applyAniso(d);
    });
    disposables.push(...built.disposables);
    built.group.position.set(spec.x, spec.startY, spec.z);
    built.group.rotation.set(0.24, idx * 1.2, idx * 0.18);
    stage.add(built.group);
    return { ...spec, mesh: built.group, y: spec.startY, baseX: spec.x, targetX: spec.x };
  });

  // Crisp 4-point showroom diamond glints rising softly
  const particleCount = 95;
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const speeds = new Float32Array(particleCount);
  const goldCol = new THREE.Color('#fff1b8');
  const silverCol = new THREE.Color('#f1f5f9');

  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 24;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 9 - 1.5;
    speeds[i] = 0.2 + Math.random() * 0.48;
    const col = Math.random() > 0.32 ? goldCol : silverCol;
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  const dustGeom = new THREE.BufferGeometry();
  dustGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  dustGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const flareTex = createDiamondFlareTexture();
  const dustMat = new THREE.PointsMaterial({
    size: 0.42,
    map: flareTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });
  const dust = new THREE.Points(dustGeom, dustMat);
  scene.add(dust);
  disposables.push(dustGeom, dustMat, flareTex);

  function updateSize() {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const portraitPhone = width < 640;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = portraitPhone ? 16.4 : 12.2;
    camera.updateProjectionMatrix();

    // Keep bars & coins framing the portrait iPhone hero beautifully around edges
    const xScale = portraitPhone ? 0.38 : width < 960 ? 0.72 : 1.0;
    const barScale = portraitPhone ? 0.66 : width < 960 ? 0.85 : 1.0;
    const coinScale = portraitPhone ? 0.72 : width < 960 ? 0.88 : 1.0;
    bars.forEach((b) => {
      b.mesh.scale.setScalar(barScale);
      b.targetX = b.baseX * xScale;
    });
    coins.forEach((c) => {
      c.mesh.scale.setScalar(coinScale);
      c.targetX = c.baseX * xScale;
    });
  }

  const resizeObserver = new ResizeObserver(updateSize);
  resizeObserver.observe(container);
  updateSize();

  let targetRotX = 0;
  let targetRotY = 0;
  function handlePointerMove(e) {
    const rect = container.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
    targetRotY = nx * 0.16;
    targetRotX = ny * 0.09;
  }
  window.addEventListener('pointermove', handlePointerMove, { passive: true });

  canvas.classList.add('is-ready');

  let rafId = 0;
  let lastTime = performance.now();
  const topEdge = 8.8;
  const bottomEdge = -8.8;

  function animate(now) {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const t = now * 0.001;

    // Sweeping spotlight creates dramatic real-time specular flashes on gold & silver bevels
    sweepLight.position.x = Math.sin(t * 0.6) * 7.5;
    sweepLight.position.y = Math.cos(t * 0.45) * 4.2;

    stage.rotation.y += (targetRotY - stage.rotation.y) * 0.04;
    stage.rotation.x += (targetRotX - stage.rotation.x) * 0.04;

    const mobile = isMobile();

    bars.forEach((b, i) => {
      b.y -= b.speed * dt;
      if (b.y < bottomEdge) b.y = topEdge;
      b.mesh.position.y = b.y;
      b.mesh.position.x = b.targetX + Math.sin(t * 0.46 + i * 2.1) * (mobile ? 0.22 : 0.48);
      b.mesh.rotation.y += b.spinY * dt;
      b.mesh.rotation.x = Math.sin(t * 0.55 + i) * 0.24 + b.spinX;
      b.mesh.rotation.z = b.tiltZ + Math.cos(t * 0.35 + i) * 0.07;
    });

    coins.forEach((c, i) => {
      c.y -= c.speed * dt;
      if (c.y < bottomEdge + 0.6) c.y = topEdge - 0.6;
      c.mesh.position.y = c.y;
      c.mesh.position.x = c.targetX + Math.cos(t * 0.58 + i * 1.8) * (mobile ? 0.2 : 0.38);
      c.mesh.rotation.y += c.spinY * dt;
      c.mesh.rotation.x = Math.sin(t * 0.72 + i) * c.spinX;
    });

    const posAttr = dustGeom.attributes.position;
    for (let i = 0; i < particleCount; i++) {
      let y = posAttr.getY(i) + speeds[i] * dt;
      if (y > 7) y = -7;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;
    dust.rotation.y = Math.sin(t * 0.1) * 0.1;

    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(animate);

  return () => {
    cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    window.removeEventListener('pointermove', handlePointerMove);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    disposables.forEach((item) => item?.dispose?.());
    envTarget.dispose();
    pmrem.dispose();
    renderer.dispose();
  };
}
