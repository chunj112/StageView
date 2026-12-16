
import * as THREE from 'three';
import { GLTFLoader } from '/three/examples/jsm/loaders/GLTFLoader.js';

function assert(predicate, message) {
  if (!predicate) throw new Error(message);
}

const vector = values => new THREE.Vector3(...values);
const loadJson = async name => {
  const response = await fetch('/export/' + name);
  assert(response.ok, name);
  return response.json();
};

async function run() {
  const manifest = await loadJson('asset-manifest.json');
  const layout = await loadJson(manifest.layoutPath);
  const loadingErrors = [];
  const manager = new THREE.LoadingManager();
  manager.onError = url => loadingErrors.push(url);
  const loader = new GLTFLoader(manager);
  const assets = new Map(await Promise.all(manifest.assets.map(async spec => {
    const { scene } = await loader.loadAsync('/export/' + spec.path);
    scene.updateMatrixWorld(true);
    let meshCount = 0;
    scene.traverse(node => {
      if (node.isMesh) {
        meshCount++;
        assert(node.geometry.attributes.normal && node.material, spec.id + ' mesh attributes');
      }
    });
    assert(meshCount === spec.meshCount, spec.id + ' decoded mesh count');
    return [spec.id, scene];
  })));
  assert(loadingErrors.length === 0, 'Image or buffer download failed');

  const world = new THREE.Scene();
  world.background = new THREE.Color('#101624');
  const arena = assets.get('arena');
  const markers = new Map();
  arena.traverse(node => {
    if (node.userData.stageviewMarker) markers.set(node.userData.stageviewMarker, node);
  });
  for (const [name, expected] of Object.entries(layout.markers)) {
    const marker = markers.get(name);
    assert(marker, 'Missing marker ' + name);
    assert(marker.getWorldPosition(new THREE.Vector3()).distanceTo(vector(expected)) < 1e-5, name);
  }

  const byType = Map.groupBy(layout.seats, seat => seat.seatType);
  const seatGroups = new Map();
  for (const [kind, sourceAsset] of [...Object.entries(layout.seatAssets), ...Object.entries(layout.seatOverviewAssets)]) {
    const seats = byType.get(kind);
    const group = new THREE.Group();
    const placement = new THREE.Matrix4();
    const current = new THREE.Matrix4();
    assets.get(sourceAsset).traverse(part => {
      if (!part.isMesh) return;
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, seats.length);
      mesh.userData.seatIds = seats.map(seat => seat.id);
      seats.forEach((seat, index) => {
        assert(index === seat.instanceId, seat.id);
        placement.makeRotationY(seat.rotationY).setPosition(vector(seat.position));
        current.multiplyMatrices(placement, part.matrixWorld);
        mesh.setMatrixAt(index, current);
        mesh.getMatrixAt(index, current);
        assert(new THREE.Vector3().setFromMatrixPosition(current).distanceTo(vector(seat.position)) < 1e-5, seat.id);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    });
    seatGroups.set(sourceAsset, group);
  }

  for (const spec of manifest.assets) world.add(seatGroups.get(spec.id) ?? assets.get(spec.id));
  const hemisphere = new THREE.HemisphereLight(0xe8eeff, 0x8b8b94, 1.55);
  const key = new THREE.DirectionalLight(0xffffff, 2.15);
  key.position.set(-15, 25, 4);
  const stageFill = new THREE.PointLight(0xa1b8ff, 150, 45);
  stageFill.position.set(0, 9, -21);
  world.add(hemisphere, key, stageFill);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(960, 540);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.append(renderer.domElement);

  const cameraFor = id => {
    const pose = layout.cameras[id === 'concert' ? 'VIP_FRONT' : 'DEFAULT_OVERVIEW'];
    const aspect = 16 / 9;
    const halfWidth = pose.frameWidth / 2;
    const camera = pose.type === 'orthographic'
      ? new THREE.OrthographicCamera(-halfWidth, halfWidth, halfWidth / aspect, -halfWidth / aspect, pose.near, pose.far)
      : new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(pose.fovYRadians), aspect, pose.near, pose.far);
    camera.position.fromArray(pose.position);
    camera.quaternion.fromArray(pose.quaternion);
    return camera;
  };
  const activeGroups = mode => manifest.profiles[mode].load.map(id => seatGroups.get(id) ?? assets.get(id));
  const paint = mode => {
    const active = new Set(activeGroups(mode));
    for (const spec of manifest.assets) {
      const node = seatGroups.get(spec.id) ?? assets.get(spec.id);
      node.visible = active.has(node);
    }
    assert(assets.get('roof').visible === (mode === 'concert'), mode + ' roof');
    key.intensity = mode === 'concert' ? 1.35 : 2.15;
    hemisphere.intensity = mode === 'concert' ? .85 : 1.55;
    renderer.render(world, cameraFor(mode));
    const { calls, triangles } = renderer.info.render;
    assert(calls > 0 && triangles > 0, mode + ' rendered geometry');
    return { id: mode, calls, triangles, roof: assets.get('roof').visible };
  };
  window.paintStageviewMode = paint;
  const seats = new Map(layout.seats.map(seat => [seat.id, seat]));
  const expected = {
    'rear-grandstand-A-1-1': 'left-grandstand-D-2-10',
    'rear-grandstand-D-1-10': 'right-grandstand-A-2-1',
  };
  const blockers = {};
  for (const mode of ['booking', 'bookingOverview', 'concert']) {
    const roots = activeGroups(mode);
    blockers[mode] = {};
    for (const [id, expectedBlocker] of Object.entries(expected)) {
      const from = vector(seats.get(id).eyePosition);
      for (const [targetName, target] of Object.entries(layout.sightlineTargets)) {
        const delta = vector(target).sub(from);
        const ray = new THREE.Raycaster(from, delta.clone().normalize(), 0, delta.length() - .025);
        const first = ray.intersectObjects(roots, true)[0];
        const actual = first?.object.userData.seatIds?.[first.instanceId];
        assert(actual === expectedBlocker, mode + ' ' + id + ' ' + targetName + ' ' + actual);
        blockers[mode][id + '/' + targetName] = actual;
      }
    }
  }
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const modes = [paint('booking'), paint('bookingOverview'), paint('concert')];
  assert(gl.getError() === gl.NO_ERROR, 'WebGL error');
  return {
    threeRevision: THREE.REVISION, browser: navigator.userAgent,
    renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    assets: assets.size, seats: layout.seats.length, loadingErrors, blockers, modes,
  };
}

window.stageviewAssetCheck = run();
