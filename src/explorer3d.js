import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function mountExplorer3D(container, places, mapUrl, onSelect) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#111b19');

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  camera.position.set(16, 18, 18);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor('#111b19');
  container.replaceChildren(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 8;
  controls.maxDistance = 42;
  controls.maxPolarAngle = Math.PI * 0.48;

  scene.add(new THREE.HemisphereLight(0xdce8dc, 0x26352e, 2.1));
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.2);
  sun.position.set(-8, 18, 10);
  scene.add(sun);

  const textureLoader = new THREE.TextureLoader();
  const texture = textureLoader.load(mapUrl);
  texture.colorSpace = THREE.SRGBColorSpace;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 1, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  scene.add(ground);

  const grid = new THREE.GridHelper(20, 20, 0x71877a, 0x35483e);
  grid.position.y = -0.06;
  scene.add(grid);

  const points = places.filter((p) => {
    const c = p.inGameCoordinates;
    if (!Array.isArray(c) || c.length !== 2 || !c.every(Number.isFinite)) return false;
    const x = c[0] * 2;
    const y = -c[1] * 2;
    return x >= -32000 && x <= 8000 && y >= -24000 && y <= 16000;
  });

  const geometry = new THREE.SphereGeometry(0.075, 7, 6);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.05 });
  const markers = new THREE.InstancedMesh(geometry, material, points.length);
  markers.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const dummy = new THREE.Object3D();
  const supported = new THREE.Color('#f0ca7d');
  const unknown = new THREE.Color('#8ca89a');
  const safeColor = new THREE.Color('#c6a0e8');

  points.forEach((place, index) => {
    const [rawX, rawY] = place.inGameCoordinates;
    const x = ((rawX * 2 + 32000) / 40000 - 0.5) * 20;
    const z = ((-rawY * 2 + 24000) / 40000 - 0.5) * 20;
    dummy.position.set(x, 0.12, z);
    dummy.scale.setScalar(place.safe ? 1.35 : (place.confidence === 'SUPPORTED' ? 1.15 : 0.85));
    dummy.updateMatrix();
    markers.setMatrixAt(index, dummy.matrix);
    markers.setColorAt(index, place.safe ? safeColor : (place.confidence === 'SUPPORTED' ? supported : unknown));
  });
  markers.instanceMatrix.needsUpdate = true;
  if (markers.instanceColor) markers.instanceColor.needsUpdate = true;
  scene.add(markers);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const onPointer = (event) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(markers, false)[0];
    if (hit && Number.isInteger(hit.instanceId)) onSelect?.(points[hit.instanceId]);
  };
  renderer.domElement.addEventListener('click', onPointer);

  const resize = () => {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  let frame = 0;
  const animate = () => {
    frame = requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  };
  animate();

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    renderer.domElement.removeEventListener('click', onPointer);
    controls.dispose();
    geometry.dispose();
    material.dispose();
    texture.dispose();
    ground.geometry.dispose();
    ground.material.dispose();
    grid.geometry.dispose();
    if (Array.isArray(grid.material)) grid.material.forEach((item) => item.dispose());
    else grid.material.dispose();
    markers.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
