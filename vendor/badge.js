// Season badge: the 3D spinning token. Mounted by the page when a student taps "See my badge".
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';

export function mountBadge(container, opts) {
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 5.5);
  // On a tall phone screen, pull the camera back so the whole token fits across the width.
  const fit = () => { camera.position.z = Math.max(5.5, 5.1 / camera.aspect); };
  fit();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
  scene.add(ambientLight);

  const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.8);
  dirLight1.position.set(5, 5, 5);
  scene.add(dirLight1);

  const dirLight2 = new THREE.DirectionalLight(0xffffff, 1.0);
  dirLight2.position.set(-5, -3, -5);
  scene.add(dirLight2);

  // State
  let frontImg = null;
  let backImg = null;
  let logoScale = 0.75;
  let spinSpeed = 1.0;
  let faceBgColor = '#ffffff';
  let rimHexColor = opts.rim || '#d4af37';

  // Helper to draw clean aspect-ratio-preserved texture onto a square canvas
  function createFaceTexture(img, bgColor, scale, placeholderText) {
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, size, size);

    if (img) {
      const maxDim = size * scale;
      const aspect = img.width / img.height;
      let drawW = maxDim;
      let drawH = maxDim;
      if (aspect > 1) {
        drawH = maxDim / aspect;
      } else {
        drawW = maxDim * aspect;
      }
      const x = (size - drawW) / 2;
      const y = (size - drawH) / 2;
      ctx.drawImage(img, x, y, drawW, drawH);
    } else {
      ctx.fillStyle = '#6b7280';
      ctx.font = 'bold 48px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(placeholderText, size / 2, size / 2);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
  }

  // Badge Geometry
  const badgeGroup = new THREE.Group();
  scene.add(badgeGroup);

  const radius = 1.8;
  const thickness = 0.18;

  // Metallic Rim (Torus + Cylinder edge)
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: rimHexColor,
    metalness: 0.75,
    roughness: 0.25
  });

  const edgeGeo = new THREE.CylinderGeometry(radius, radius, thickness, 64, 1, true);
  edgeGeo.rotateX(Math.PI / 2);
  const edgeMesh = new THREE.Mesh(edgeGeo, rimMaterial);
  badgeGroup.add(edgeMesh);

  const torusGeo = new THREE.TorusGeometry(radius, 0.05, 24, 64);
  const frontRim = new THREE.Mesh(torusGeo, rimMaterial);
  frontRim.position.z = thickness / 2;
  badgeGroup.add(frontRim);

  const backRim = new THREE.Mesh(torusGeo, rimMaterial);
  backRim.position.z = -thickness / 2;
  badgeGroup.add(backRim);

  // Front & Back Faces
  const faceGeo = new THREE.CircleGeometry(radius - 0.01, 64);
  const frontMat = new THREE.MeshStandardMaterial({
    map: createFaceTexture(null, faceBgColor, logoScale, ''),
    roughness: 0.4,
    metalness: 0.05
  });
  const frontMesh = new THREE.Mesh(faceGeo, frontMat);
  frontMesh.position.z = thickness / 2 + 0.001;
  badgeGroup.add(frontMesh);

  const backMat = new THREE.MeshStandardMaterial({
    map: createFaceTexture(null, faceBgColor, logoScale, ''),
    roughness: 0.4,
    metalness: 0.05
  });
  const backMesh = new THREE.Mesh(faceGeo, backMat);
  backMesh.rotation.y = Math.PI;
  backMesh.position.z = -thickness / 2 - 0.001;
  badgeGroup.add(backMesh);

  function updateTextures() {
    if (frontMat.map) frontMat.map.dispose();
    if (backMat.map) backMat.map.dispose();
    frontMat.map = createFaceTexture(frontImg, faceBgColor, logoScale, '');
    backMat.map = createFaceTexture(backImg, faceBgColor, logoScale, '');
    frontMat.needsUpdate = true;
    backMat.needsUpdate = true;
  }

  function loadImage(src, isFront) {
    const img = new Image();
    img.onload = () => {
      if (isFront) frontImg = img;
      else backImg = img;
      updateTextures();
    };
    img.src = src;
  }
  loadImage(opts.front, true);
  loadImage(opts.back, false);

  function onResize() {
    camera.aspect = container.clientWidth / container.clientHeight;
    fit();
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  }
  window.addEventListener('resize', onResize);

  const clock = new THREE.Clock();
  let raf = 0, stopped = false;
  function animate() {
    if (stopped) return;
    raf = requestAnimationFrame(animate);
    const delta = clock.getDelta();
    badgeGroup.rotation.y += delta * spinSpeed;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  return {
    dispose() {
      stopped = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      if (frontMat.map) frontMat.map.dispose();
      if (backMat.map) backMat.map.dispose();
      [frontMat, backMat, rimMaterial].forEach((m) => m.dispose());
      [faceGeo, edgeGeo, torusGeo].forEach((g) => g.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
  };
}
