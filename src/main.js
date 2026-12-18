import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEVICES, DEVICE_LIST, SUBSYSTEM_LIST } from './devices/index.js';
import { StarkHandTracker } from './handTracker.js';

// DOM Elements
const container = document.getElementById('three-container');
const videoEl = document.getElementById('webcam');
const overlayCanvas = document.getElementById('hand-overlay');
const gestureStatusEl = document.getElementById('gesture-status');
const deviceSwitcherEl = document.getElementById('device-switcher');
const subsystemBarEl = document.getElementById('subsystem-bar');
const deviceTitleEl = document.getElementById('device-title');
const telemetryGridEl = document.getElementById('telemetry-grid');
const btnCamera = document.getElementById('btn-camera');
const btnReassemble = document.getElementById('btn-reassemble');
const btnScan = document.getElementById('btn-scan');
const btnDrilldown = document.getElementById('btn-drilldown');
const explodeSlider = document.getElementById('explode-slider');
const explodePct = document.getElementById('explode-pct');
const hoverTagEl = document.getElementById('hover-tag');

const partCodeEl = document.getElementById('part-code');
const partNameEl = document.getElementById('part-name');
const partMaterialEl = document.getElementById('part-material');
const partDimsEl = document.getElementById('part-dims');
const partDescEl = document.getElementById('part-desc');
const partSafetyEl = document.getElementById('part-safety');
const partsListHeaderEl = document.getElementById('parts-list-header');
const partsListEl = document.getElementById('parts-list');

// Three.js Scene
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0.35, 1.0, 20.0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 4;
controls.maxDistance = 32;

// Lighting
scene.add(new THREE.AmbientLight(0xdbeafe, 0.92));

const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(6, 10, 8);
scene.add(keyLight);

const cyanRim = new THREE.DirectionalLight(0x38bdf8, 1.6);
cyanRim.position.set(-8, 4, -6);
scene.add(cyanRim);

const amberFill = new THREE.DirectionalLight(0xf59e0b, 0.65);
amberFill.position.set(4, -6, 4);
scene.add(amberFill);

// Active Device State
let currentDevice = null;
let deviceRoot = null;
let parts = [];
let currentSpecs = [];
const listItems = new Map();
const deviceTabs = new Map();

let explosionTarget = 0;
let explosionCurrent = 0;
let selectedPartId = null;
let hoveredPartId = null;
let hologramMode = false;

// Drag / Pinch State
const raycaster = new THREE.Raycaster();
const dragPlane = new THREE.Plane();
const dragOffset = new THREE.Vector3();
const intersectPoint = new THREE.Vector3();
let activeDragPart = null;
let isMouseDragging = false;
let wasHandPinching = false;

// Build Top-Level Device Switcher Tabs
for (const dev of DEVICE_LIST) {
  const btn = document.createElement('button');
  btn.className = 'device-tab';
  btn.textContent = dev.shortLabel;
  btn.dataset.deviceId = dev.id;
  btn.addEventListener('click', () => loadDevice(dev.id));
  deviceSwitcherEl.appendChild(btn);
  deviceTabs.set(dev.id, btn);
}

function renderSubsystemBar() {
  subsystemBarEl.innerHTML = '';
  const isVantroOrSub =
    currentDevice?.id === 'vantro-x1' ||
    currentDevice?.parentDeviceId === 'vantro-x1';

  subsystemBarEl.classList.toggle('hidden', !isVantroOrSub);
  if (!isVantroOrSub) return;

  if (currentDevice?.parentDeviceId) {
    const backBtn = document.createElement('button');
    backBtn.className = 'sub-pill back-btn';
    backBtn.textContent = '← Back to Full Vantro X1 Assembly';
    backBtn.addEventListener('click', () => loadDevice(currentDevice.parentDeviceId));
    subsystemBarEl.appendChild(backBtn);
  }

  for (const sub of SUBSYSTEM_LIST) {
    const b = document.createElement('button');
    b.className = 'sub-pill';
    b.dataset.deviceId = sub.id;
    b.classList.toggle('active', currentDevice?.id === sub.id);
    b.textContent = `${sub.shortLabel} (${sub.parts.length})`;
    b.addEventListener('click', () => loadDevice(sub.id));
    subsystemBarEl.appendChild(b);
  }
}

function disposeObject3D(obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) {
        for (const m of child.material) m.dispose();
      } else {
        child.material.dispose();
      }
    }
  });
}

function setExplosion(val) {
  explosionTarget = THREE.MathUtils.clamp(val, 0, 1);
  const pct = Math.round(explosionTarget * 100);
  explodeSlider.value = String(pct);
  explodePct.textContent = `${pct}%`;
}

function reassembleAll() {
  setExplosion(0);
  for (const p of parts) {
    p.userData.manualOffset.set(0, 0, 0);
  }
  selectPart(null);
}

function updatePartHighlights() {
  for (const p of parts) {
    const id = p.userData.id;
    const isSel = id === selectedPartId;
    const isHov = id === hoveredPartId;

    for (const wire of p.userData.wireframes) {
      wire.material.color.setHex(isSel ? 0xf59e0b : 0x38bdf8);
      wire.material.opacity = isSel
        ? 0.9
        : isHov
        ? 0.65
        : hologramMode
        ? 0.55
        : 0.14;
    }

    for (const mesh of p.userData.meshes) {
      const baseEmissive = p.userData.baseEmissives.get(mesh);
      if (!mesh.material || !mesh.material.emissive || !baseEmissive) continue;
      if (isSel) {
        mesh.material.emissive.setHex(0xb45309);
        mesh.material.emissiveIntensity = 0.42;
      } else if (isHov) {
        mesh.material.emissive.setHex(0x0284c7);
        mesh.material.emissiveIntensity = 0.35;
      } else {
        mesh.material.emissive.copy(baseEmissive);
        mesh.material.emissiveIntensity =
          id === 'fuel' ? 0.38 : id === 'waterTank' ? 0.28 : 1.0;
      }
    }
  }
}

function selectPart(id) {
  selectedPartId = id;
  for (const [pid, li] of listItems.entries()) {
    li.classList.toggle('selected', pid === id);
  }
  updatePartHighlights();

  if (!id && currentDevice) {
    const s = currentDevice.defaultSummary;
    partCodeEl.textContent = 'SELECT OR PINCH A PART';
    partNameEl.textContent = s.title;
    partMaterialEl.textContent = s.material;
    partDimsEl.textContent = s.dimensions;
    partDescEl.textContent = s.desc;
    partSafetyEl.textContent = s.safety;
    btnDrilldown.classList.add('hidden');
    btnDrilldown.dataset.targetSubsystem = '';
    return;
  }

  const spec = currentSpecs.find((p) => p.id === id);
  if (!spec) return;
  partCodeEl.textContent = spec.code;
  partNameEl.textContent = spec.name;
  partMaterialEl.textContent = spec.material;
  partDimsEl.textContent = spec.dimensions;
  partDescEl.textContent = spec.functionDesc;
  partSafetyEl.textContent = spec.safetyNote;

  if (spec.subsystemId && DEVICES[spec.subsystemId]) {
    btnDrilldown.classList.remove('hidden');
    btnDrilldown.dataset.targetSubsystem = spec.subsystemId;
    btnDrilldown.textContent = `Disassemble ${DEVICES[spec.subsystemId].shortLabel} (${DEVICES[spec.subsystemId].parts.length} parts) →`;
  } else {
    btnDrilldown.classList.add('hidden');
    btnDrilldown.dataset.targetSubsystem = '';
  }
}

function setHover(id, screenX = 0, screenY = 0) {
  if (id !== hoveredPartId) {
    hoveredPartId = id;
    updatePartHighlights();
  }
  if (id && !activeDragPart) {
    const spec = currentSpecs.find((p) => p.id === id);
    if (spec) {
      hoverTagEl.innerHTML = `<span>${spec.code}</span>${spec.name}`;
      hoverTagEl.style.left = `${screenX}px`;
      hoverTagEl.style.top = `${screenY}px`;
      hoverTagEl.classList.add('visible');
      renderer.domElement.style.cursor = 'grab';
      return;
    }
  }
  hoverTagEl.classList.remove('visible');
  renderer.domElement.style.cursor = activeDragPart ? 'grabbing' : 'default';
}

function applyHologramToDevice() {
  for (const p of parts) {
    for (const mesh of p.userData.meshes) {
      mesh.material.wireframe = hologramMode;
    }
  }
  updatePartHighlights();
}

function toggleHologramMode() {
  hologramMode = !hologramMode;
  btnScan.classList.toggle('active', hologramMode);
  applyHologramToDevice();
}

function loadDevice(deviceId) {
  const dev = DEVICES[deviceId] || DEVICE_LIST[0];
  currentDevice = dev;
  currentSpecs = dev.parts;

  activeDragPart = null;
  isMouseDragging = false;
  hoveredPartId = null;
  selectedPartId = null;
  setHover(null);

  if (deviceRoot) {
    scene.remove(deviceRoot);
    disposeObject3D(deviceRoot);
  }

  const built = dev.buildAssembly();
  deviceRoot = built.root;
  parts = built.parts;
  deviceRoot.rotation.set(...dev.rootRotation);
  scene.add(deviceRoot);

  camera.position.set(...dev.cameraPos);
  controls.target.set(0, 0, 0);
  controls.update();

  explosionTarget = 0;
  explosionCurrent = 0;
  explodeSlider.value = '0';
  explodePct.textContent = '0%';

  const activeTopId = dev.parentDeviceId || dev.id;
  for (const [id, btn] of deviceTabs.entries()) {
    btn.classList.toggle('active', id === activeTopId);
  }
  renderSubsystemBar();

  deviceTitleEl.innerHTML = `${dev.title} <span class="badge">${dev.badge}</span>`;
  telemetryGridEl.innerHTML = dev.telemetry
    .map((t) => `<div><span>${t.label}</span><strong>${t.value}</strong></div>`)
    .join('');

  partsListEl.innerHTML = '';
  listItems.clear();
  partsListHeaderEl.textContent = `COMPONENTS (${currentSpecs.length})`;
  for (const spec of currentSpecs) {
    const li = document.createElement('li');
    const subMark = spec.subsystemId ? ' ↳' : '';
    li.innerHTML = `<span>${spec.name}${subMark}</span><span class="code">${spec.code}</span>`;
    li.addEventListener('click', () => {
      selectPart(spec.id);
      if (explosionTarget < 0.35) {
        setExplosion(0.65);
      }
    });
    li.addEventListener('dblclick', () => {
      if (spec.subsystemId) loadDevice(spec.subsystemId);
    });
    partsListEl.appendChild(li);
    listItems.set(spec.id, li);
  }

  selectPart(null);
  applyHologramToDevice();
}

// Raycast helper using normalized screen coordinates [0..1]
function raycastPart(normX, normY) {
  if (!deviceRoot) return null;
  const ndc = new THREE.Vector2(normX * 2 - 1, -(normY * 2 - 1));
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(deviceRoot.children, true);
  for (const hit of hits) {
    const partId = hit.object.userData?.partId;
    if (partId) {
      const partGroup = parts.find((p) => p.userData.id === partId);
      if (partGroup) return { partGroup, point: hit.point };
    }
  }
  return null;
}

function beginGrab(partGroup, hitPoint, normX, normY) {
  activeDragPart = partGroup;
  selectPart(partGroup.userData.id);
  setHover(null);
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hitPoint);
  const worldPos = new THREE.Vector3();
  partGroup.getWorldPosition(worldPos);
  dragOffset.copy(worldPos).sub(hitPoint);

  const ndc = new THREE.Vector2(normX * 2 - 1, -(normY * 2 - 1));
  raycaster.setFromCamera(ndc, camera);
}

function updateGrab(normX, normY) {
  if (!activeDragPart || !deviceRoot) return;
  const ndc = new THREE.Vector2(normX * 2 - 1, -(normY * 2 - 1));
  raycaster.setFromCamera(ndc, camera);
  if (raycaster.ray.intersectPlane(dragPlane, intersectPoint)) {
    const desiredWorld = intersectPoint.clone().add(dragOffset);
    const desiredLocal = deviceRoot.worldToLocal(desiredWorld);
    const baseLocal = activeDragPart.userData.assembledPos
      .clone()
      .addScaledVector(activeDragPart.userData.explodeOffset, explosionCurrent);
    activeDragPart.userData.manualOffset.copy(desiredLocal).sub(baseLocal);
  }
}

function endGrab() {
  activeDragPart = null;
  renderer.domElement.style.cursor = 'default';
}

// Mouse / Pointer Fallback
renderer.domElement.addEventListener('pointerdown', (e) => {
  const nx = e.clientX / window.innerWidth;
  const ny = e.clientY / window.innerHeight;
  const hit = raycastPart(nx, ny);
  if (hit) {
    controls.enabled = false;
    isMouseDragging = true;
    beginGrab(hit.partGroup, hit.point, nx, ny);
  }
});

renderer.domElement.addEventListener('dblclick', (e) => {
  const nx = e.clientX / window.innerWidth;
  const ny = e.clientY / window.innerHeight;
  const hit = raycastPart(nx, ny);
  const subId = hit?.partGroup?.userData?.spec?.subsystemId;
  if (subId && DEVICES[subId]) {
    loadDevice(subId);
  }
});

window.addEventListener('pointermove', (e) => {
  const nx = e.clientX / window.innerWidth;
  const ny = e.clientY / window.innerHeight;
  if (isMouseDragging && activeDragPart) {
    updateGrab(nx, ny);
    return;
  }
  if (!cameraActive && e.target === renderer.domElement) {
    const hit = raycastPart(nx, ny);
    setHover(hit ? hit.partGroup.userData.id : null, e.clientX, e.clientY);
  } else if (!cameraActive) {
    setHover(null);
  }
});

window.addEventListener('pointerup', () => {
  if (isMouseDragging) {
    isMouseDragging = false;
    endGrab();
    controls.enabled = true;
  }
});

// UI Buttons
explodeSlider.addEventListener('input', (e) => {
  setExplosion(Number(e.target.value) / 100);
});
btnReassemble.addEventListener('click', reassembleAll);
btnScan.addEventListener('click', toggleHologramMode);
btnDrilldown.addEventListener('click', () => {
  const target = btnDrilldown.dataset.targetSubsystem;
  if (target && DEVICES[target]) {
    loadDevice(target);
  }
});

// Hand Tracker Setup
const tracker = new StarkHandTracker(videoEl, overlayCanvas);
let cameraActive = false;

btnCamera.addEventListener('click', async () => {
  if (cameraActive) {
    tracker.stopCamera();
    videoEl.classList.remove('active');
    cameraActive = false;
    btnCamera.textContent = 'Enable AR Camera + Gestures';
    btnCamera.classList.remove('active');
    gestureStatusEl.textContent = 'MODE: MOUSE / TOUCH FALLBACK';
    setHover(null);
    return;
  }

  try {
    btnCamera.disabled = true;
    btnCamera.textContent = 'Loading Hand AI...';
    if (!tracker.ready) {
      await tracker.init();
    }
    await tracker.startCamera();
    videoEl.classList.add('active');
    cameraActive = true;
    btnCamera.textContent = 'Disable AR Camera';
    btnCamera.classList.add('active');
    gestureStatusEl.textContent = `AR (${tracker.delegate}) ACTIVE // SHOW HANDS`;
  } catch (err) {
    console.error(err);
    gestureStatusEl.textContent = 'CAMERA ERROR — USING MOUSE MODE';
    btnCamera.textContent = 'Enable AR Camera + Gestures';
  } finally {
    btnCamera.disabled = false;
  }
});

// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const initialParam = new URLSearchParams(window.location.search).get('device');
loadDevice(initialParam && DEVICES[initialParam] ? initialParam : 'vantro-x1');

// Diagnostic & Test Inspection API
window.__STARK_AR__ = {
  getDeviceId: () => currentDevice?.id || null,
  setDevice: (id) => loadDevice(id),
  getExplosion: () => ({ target: explosionTarget, current: explosionCurrent }),
  setExplosion,
  reassembleAll,
  selectPart,
  toggleHologramMode,
  getSelectedPartId: () => selectedPartId,
  getHologramMode: () => hologramMode,
  getPartsSummary: () =>
    parts.map((p) => {
      const box = new THREE.Box3().setFromObject(p);
      const center = new THREE.Vector3();
      box.getCenter(center);
      const projected = center.clone().project(camera);
      return {
        id: p.userData.id,
        code: p.userData.spec.code,
        name: p.userData.spec.name,
        position: p.position.toArray(),
        manualOffset: p.userData.manualOffset.toArray(),
        screenX: (projected.x * 0.5 + 0.5) * window.innerWidth,
        screenY: (-projected.y * 0.5 + 0.5) * window.innerHeight,
        bboxMin: box.min.toArray(),
        bboxMax: box.max.toArray(),
      };
    }),
  getRootRotation: () =>
    deviceRoot ? deviceRoot.rotation.toArray().slice(0, 3) : [0, 0, 0],
  getAssemblyBounds: () => {
    if (!deviceRoot) return { min: [0, 0, 0], max: [0, 0, 0], size: [0, 0, 0] };
    deviceRoot.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const p of parts) box.expandByObject(p);
    const size = new THREE.Vector3();
    box.getSize(size);
    return {
      min: box.min.toArray(),
      max: box.max.toArray(),
      size: size.toArray(),
    };
  },
};

// Main Render Loop
let lastFrameTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.1, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  if (cameraActive) {
    const gesture = tracker.detect(now);
    if (gesture) {
      gestureStatusEl.textContent = gesture.gestureLabel;

      if (gesture.mode === 'TWO_HAND_EXPLODE') {
        if (wasHandPinching) {
          wasHandPinching = false;
          if (!isMouseDragging) endGrab();
        }
        const mapped = (gesture.twoHandSpread - 0.16) / 0.44;
        setExplosion(mapped);
        setHover(null);
      } else if (gesture.mode === 'FIST_REASSEMBLE') {
        if (wasHandPinching) {
          wasHandPinching = false;
          if (!isMouseDragging) endGrab();
        }
        reassembleAll();
        setHover(null);
      } else if (gesture.mode === 'PINCH_GRAB' && gesture.primaryCursor) {
        const { x, y } = gesture.primaryCursor;
        if (!wasHandPinching) {
          const hit = raycastPart(x, y);
          if (hit) {
            beginGrab(hit.partGroup, hit.point, x, y);
          }
        } else if (activeDragPart) {
          updateGrab(x, y);
        }
        wasHandPinching = true;
      } else {
        if (wasHandPinching) {
          wasHandPinching = false;
          if (!isMouseDragging) endGrab();
        }
        if (gesture.mode === 'OPEN_PALM_ORBIT' && gesture.primaryCursor && deviceRoot) {
          const targetRotY = (gesture.primaryCursor.x - 0.5) * Math.PI * 1.8;
          const targetRotX = (gesture.primaryCursor.y - 0.5) * Math.PI * 0.7;
          const rotFactor = 1 - Math.exp(-6.0 * dt);
          deviceRoot.rotation.y = THREE.MathUtils.lerp(
            deviceRoot.rotation.y,
            targetRotY,
            rotFactor
          );
          deviceRoot.rotation.x = THREE.MathUtils.lerp(
            deviceRoot.rotation.x,
            targetRotX,
            rotFactor
          );
        }
        if (gesture.primaryCursor) {
          const { x, y } = gesture.primaryCursor;
          const hit = raycastPart(x, y);
          setHover(
            hit ? hit.partGroup.userData.id : null,
            x * window.innerWidth,
            y * window.innerHeight
          );
        } else {
          setHover(null);
        }
      }
    }
  } else if (!isMouseDragging && explosionCurrent < 0.05 && deviceRoot) {
    deviceRoot.rotation.y += 0.16 * dt;
  }

  const expFactor = 1 - Math.exp(-7.0 * dt);
  const posFactor = 1 - Math.exp(-11.0 * dt);
  explosionCurrent = THREE.MathUtils.lerp(explosionCurrent, explosionTarget, expFactor);

  for (const p of parts) {
    const targetPos = p.userData.assembledPos
      .clone()
      .addScaledVector(p.userData.explodeOffset, explosionCurrent)
      .add(p.userData.manualOffset);
    p.position.lerp(targetPos, posFactor);

    const line = p.userData.tetherLine;
    const dist = p.position.distanceTo(p.userData.assembledPos);
    const posAttr = line.geometry.attributes.position;
    posAttr.setXYZ(1, p.position.x, p.position.y, p.position.z);
    posAttr.needsUpdate = true;
    line.material.opacity = THREE.MathUtils.clamp(dist * 0.35, 0, 0.55);
    line.material.color.setHex(
      p.userData.id === selectedPartId ? 0xf59e0b : 0x38bdf8
    );
  }

  controls.update();
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
