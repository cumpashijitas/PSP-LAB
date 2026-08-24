// PSP LAB — orbe 3D del hero (Three.js)
// Animación corta y continua (no depende del scroll): el orbe gira
// lento todo el tiempo, detrás del texto, que siempre queda por encima.

import * as THREE from "three";

export function initHeroOrb(canvas, options = {}) {
  const reducedMotion = !!options.reducedMotion;
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(0, 0, 8.5);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const rig = new THREE.Group();
  scene.add(rig);

  // jaula de líneas — esfera de aristas, minimalista
  const cageGeo = new THREE.IcosahedronGeometry(2.5, 2);
  const cageEdges = new THREE.EdgesGeometry(cageGeo, 1);
  const cageMat = new THREE.LineBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.55,
  });
  const cage = new THREE.LineSegments(cageEdges, cageMat);
  rig.add(cage);

  // núcleo de vidrio azul, translúcido, con brillo
  const coreGeo = new THREE.IcosahedronGeometry(1.5, 3);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    metalness: 0,
    roughness: 0.1,
    transmission: 0.82,
    thickness: 1.4,
    ior: 1.4,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    emissive: 0x2563eb,
    emissiveIntensity: 0.28,
    transparent: true,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  rig.add(core);

  // puntos sutiles en los vértices
  const dotsGeo = new THREE.IcosahedronGeometry(2.5, 2);
  const dotsMat = new THREE.PointsMaterial({
    color: 0x8fb4ff,
    size: 0.04,
    transparent: true,
    opacity: 0.7,
    sizeAttenuation: true,
  });
  const dots = new THREE.Points(dotsGeo, dotsMat);
  rig.add(dots);

  // luces — estudio oscuro, rim light azul
  scene.add(new THREE.AmbientLight(0x1c2540, 1.1));
  const rimBlue = new THREE.PointLight(0x3b82f6, 16, 22);
  rimBlue.position.set(-3.5, 2.5, -2);
  scene.add(rimBlue);
  const rimBlue2 = new THREE.PointLight(0x1d4ed8, 12, 22);
  rimBlue2.position.set(4, -2, -3);
  scene.add(rimBlue2);
  const key = new THREE.PointLight(0xd7e4ff, 4, 18);
  key.position.set(1, 3.5, 6);
  scene.add(key);

  const clock = new THREE.Clock();

  function tick() {
    const dt = clock.getDelta();
    if (!reducedMotion) {
      // animación corta y continua: una vuelta completa cada ~50s, sin scroll
      rig.rotation.y += dt * 0.13;
      rig.rotation.x = Math.sin(clock.elapsedTime * 0.15) * 0.12;
      core.rotation.y -= dt * 0.1;
      dots.rotation.copy(rig.rotation);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener("resize", onResize);
}
