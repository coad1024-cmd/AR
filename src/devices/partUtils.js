import * as THREE from 'three';

/**
 * Creates a helical spring or heating coil mesh along the Y axis.
 */
export function createHelicalCoil(radius, height, coils, tubeRadius, material) {
  const points = [];
  const segments = coils * 18;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * coils * Math.PI * 2;
    points.push(
      new THREE.Vector3(
        Math.cos(angle) * radius,
        (t - 0.5) * height,
        Math.sin(angle) * radius
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const geom = new THREE.TubeGeometry(curve, segments, tubeRadius, 8, false);
  return new THREE.Mesh(geom, material);
}

/**
 * Creates a shared part registrar and invisible hit-proxy helper for any
 * multi-part CAD assembly in the Stark AR viewport.
 */
export function createAssemblyHelpers(partSpecs) {
  const root = new THREE.Group();
  const tetherGroup = new THREE.Group();
  root.add(tetherGroup);

  const parts = [];
  const partMap = Object.fromEntries(partSpecs.map((p) => [p.id, p]));

  const hitProxyMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });

  const addHitProxy = (group, geom, x = 0, y = 0, z = 0) => {
    const proxy = new THREE.Mesh(geom, hitProxyMat);
    proxy.position.set(x, y, z);
    proxy.userData.isHitProxy = true;
    group.add(proxy);
  };

  const registerPart = (id, group, assembledPos) => {
    const spec = partMap[id];
    group.position.copy(assembledPos);

    const tetherGeom = new THREE.BufferGeometry().setFromPoints([
      assembledPos.clone(),
      assembledPos.clone(),
    ]);
    const tetherMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
    });
    const tetherLine = new THREE.Line(tetherGeom, tetherMat);
    tetherLine.raycast = () => {};
    tetherGroup.add(tetherLine);

    group.userData = {
      id,
      spec,
      assembledPos: assembledPos.clone(),
      explodeOffset: new THREE.Vector3(...spec.explodeOffset),
      manualOffset: new THREE.Vector3(0, 0, 0),
      tetherLine,
      meshes: [],
      wireframes: [],
      baseEmissives: new Map(),
      baseOpacities: new Map(),
    };

    group.traverse((child) => {
      if (child.isMesh) {
        child.userData.partId = id;
        if (child.userData.isHitProxy) {
          child.castShadow = false;
          child.receiveShadow = false;
          return;
        }
        child.castShadow = true;
        child.receiveShadow = true;
        group.userData.meshes.push(child);
        if (child.material) {
          if (child.material.emissive) {
            group.userData.baseEmissives.set(
              child,
              child.material.emissive.clone()
            );
          }
          group.userData.baseOpacities.set(child, child.material.opacity ?? 1);
        }

        const edges = new THREE.EdgesGeometry(child.geometry, 28);
        const lineMat = new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.14,
        });
        const wire = new THREE.LineSegments(edges, lineMat);
        wire.raycast = () => {};
        child.add(wire);
        group.userData.wireframes.push(wire);
      }
    });

    root.add(group);
    parts.push(group);
    return group;
  };

  return { root, parts, tetherGroup, addHitProxy, registerPart };
}
