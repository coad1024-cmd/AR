import * as THREE from 'three';
import { LIGHTER_PARTS } from './lighterSpecs.js';

/**
 * Creates a rounded-rectangle / stadium 2D shape for oval-profile extrusion.
 * Scale: 1 Three.js unit = 10 mm.
 */
function createOvalShape(width, depth) {
  const shape = new THREE.Shape();
  const r = depth / 2;
  const straightHalf = Math.max(0, width / 2 - r);

  shape.moveTo(-straightHalf, -r);
  shape.lineTo(straightHalf, -r);
  shape.absarc(straightHalf, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-straightHalf, r);
  shape.absarc(-straightHalf, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return shape;
}

/**
 * Creates a helical spring mesh along the Y axis.
 */
function createHelicalSpring(radius, height, coils, tubeRadius, material) {
  const points = [];
  const segments = coils * 18;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * coils * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = (t - 0.5) * height;
    points.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const geom = new THREE.TubeGeometry(curve, segments, tubeRadius, 8, false);
  return new THREE.Mesh(geom, material);
}

/**
 * Builds a U-shaped stamped stainless-steel windshield hood covering the
 * burner side (+X) with side ventilation slots and a top flame chimney port.
 */
function createWindshieldGroup(steelMat, darkSteelMat) {
  const g = new THREE.Group();
  const hoodMat = steelMat.clone();
  hoodMat.side = THREE.DoubleSide;

  // Local origin sits at (X = +0.76, Y = 3.25, Z = 0) in root space
  // height = 1.70 -> Y spans [-0.85, +0.85] -> root [+2.40, +4.10]
  const wallThickness = 0.06;
  const height = 1.70;

  // Curved front nose (at +X)
  const noseGeom = new THREE.CylinderGeometry(0.66, 0.66, height, 24, 1, true, 0, Math.PI);
  const noseMesh = new THREE.Mesh(noseGeom, hoodMat);
  noseMesh.position.set(-0.08, 0, 0);
  noseMesh.scale.set(0.75, 1, 1);
  g.add(noseMesh);

  // Side flanges with realistic rectangular air-intake vent slots
  for (const zSign of [-1, 1]) {
    const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.50, wallThickness), hoodMat);
    lowerRail.position.set(-0.22, -0.60, zSign * 0.63);
    const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, wallThickness), hoodMat);
    upperRail.position.set(-0.22, 0.51, zSign * 0.63);
    const rearPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, wallThickness), hoodMat);
    rearPost.position.set(-0.375, -0.09, zSign * 0.63);
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, wallThickness), hoodMat);
    frontPost.position.set(-0.065, -0.09, zSign * 0.63);
    g.add(lowerRail, upperRail, rearPost, frontPost);
  }

  // Top chimney deck with circular flame aperture centered over valve (X_local = -0.08 -> root +0.68)
  const topShape = new THREE.Shape();
  topShape.moveTo(-0.43, -0.66);
  topShape.lineTo(-0.08, -0.66);
  topShape.absellipse(-0.08, 0, 0.495, 0.66, -Math.PI / 2, Math.PI / 2, false, 0);
  topShape.lineTo(-0.43, 0.66);
  topShape.closePath();

  const holePath = new THREE.Path();
  holePath.absarc(-0.08, 0, 0.25, 0, Math.PI * 2, true);
  topShape.holes.push(holePath);

  const topGeom = new THREE.ExtrudeGeometry(topShape, {
    depth: 0.05,
    bevelEnabled: false,
    curveSegments: 24,
  });
  topGeom.rotateX(-Math.PI / 2);
  topGeom.translate(0, 0.80, 0);
  const topMesh = new THREE.Mesh(topGeom, hoodMat);
  g.add(topMesh);

  // Stamped chimney lip around flame hole
  const portRing = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.032, 10, 24), darkSteelMat.clone());
  portRing.rotation.x = Math.PI / 2;
  portRing.position.set(-0.08, 0.85, 0);
  g.add(portRing);

  return g;
}

/**
 * Builds the segmented 10-part BIC Classic Maxi (J26) 3D lighter assembly.
 * Exact scale: 1 Three.js unit = 10 mm -> 8.20 (H) x 2.50 (W) x 1.50 (D).
 * Returns { root, parts, tetherGroup }.
 */
export function buildLighterAssembly() {
  const root = new THREE.Group();
  const tetherGroup = new THREE.Group();
  root.add(tetherGroup);

  const parts = [];
  const partMap = Object.fromEntries(LIGHTER_PARTS.map((p) => [p.id, p]));

  const makeMaterials = {
    delrin: () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xdc2626,
        roughness: 0.24,
        metalness: 0.05,
        clearcoat: 0.72,
        clearcoatRoughness: 0.14,
        transparent: true,
        opacity: 0.86,
      }),
    collar: () =>
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.45,
        metalness: 0.12,
      }),
    steel: () =>
      new THREE.MeshStandardMaterial({
        color: 0xdbe2ea,
        roughness: 0.22,
        metalness: 0.88,
      }),
    darkSteel: () =>
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.34,
        metalness: 0.82,
      }),
    brass: () =>
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.24,
        metalness: 0.9,
      }),
    fuel: () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.38,
        roughness: 0.12,
        metalness: 0.0,
        transmission: 0.38,
        transparent: true,
        opacity: 0.74,
      }),
    flint: () =>
      new THREE.MeshStandardMaterial({
        color: 0x374151,
        roughness: 0.62,
        metalness: 0.48,
      }),
    lever: () =>
      new THREE.MeshStandardMaterial({
        color: 0xb91c1c,
        roughness: 0.32,
        metalness: 0.06,
      }),
  };

  const registerPart = (id, group, assembledPos) => {
    const spec = partMap[id];
    group.position.copy(assembledPos);

    // Create a tether line from origin anchor to current position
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
        if (child.material && child.material.emissive) {
          group.userData.baseEmissives.set(
            child,
            child.material.emissive.clone()
          );
        }

        // Subtle Stark holographic edge lines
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

  const hitProxyMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });

  const addHitProxy = (group, geom, y = 0, x = 0) => {
    const proxy = new THREE.Mesh(geom, hitProxyMat);
    proxy.position.set(x, y, 0);
    proxy.userData.isHitProxy = true;
    group.add(proxy);
  };

  // 1. Delrin® Body Shell (Tank): 61.5 mm tall -> root Y in [-4.10, +2.05], 25 mm x 15 mm
  {
    const g = new THREE.Group();
    const delrinMat = makeMaterials.delrin();
    const collarMat = makeMaterials.collar();

    const outerShape = createOvalShape(2.5, 1.5);
    const bodyGeom = new THREE.ExtrudeGeometry(outerShape, {
      depth: 6.01, // + 2*0.07 bevel = 6.15 units
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.04,
      bevelSegments: 4,
      curveSegments: 24,
    });
    bodyGeom.rotateX(-Math.PI / 2);
    bodyGeom.translate(0, -3.005, 0); // local Y in [-3.075, +3.075]
    g.add(new THREE.Mesh(bodyGeom, delrinMat));

    // Black Delrin® top collar: root Y in [+2.05, +2.42] -> local [+3.075, +3.445]
    const collarShape = createOvalShape(2.38, 1.38);
    const collarGeom = new THREE.ExtrudeGeometry(collarShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 20,
    });
    collarGeom.rotateX(-Math.PI / 2);
    collarGeom.translate(0, 3.08, 0);
    g.add(new THREE.Mesh(collarGeom, collarMat));

    // Twin ear posts supporting spark wheel axle at root Y = 3.24 (local Y = 4.265)
    const earGeom = new THREE.BoxGeometry(0.46, 0.92, 0.16);
    for (const zSign of [-1, 1]) {
      const ear = new THREE.Mesh(earGeom, collarMat);
      ear.position.set(0.0, 3.88, zSign * 0.36);
      g.add(ear);
    }

    registerPart('casing', g, new THREE.Vector3(0, -1.025, 0));
  }

  // 2. Isobutane Fuel Core (inside tank cavity, root Y in [-3.75, +0.95])
  {
    const g = new THREE.Group();
    const fuelShape = createOvalShape(2.08, 1.12);
    const fuelGeom = new THREE.ExtrudeGeometry(fuelShape, {
      depth: 4.62,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 3,
      curveSegments: 20,
    });
    fuelGeom.rotateX(-Math.PI / 2);
    fuelGeom.translate(0, -2.31, 0);
    g.add(new THREE.Mesh(fuelGeom, makeMaterials.fuel()));
    registerPart('fuel', g, new THREE.Vector3(0, -1.40, 0));
  }

  // 3. Brass Gas Jet & Valve (X = +0.68, root Y in [2.09, 3.21])
  {
    const g = new THREE.Group();
    const brassMat = makeMaterials.brass();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 20), brassMat);
    base.position.y = -0.35;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.52, 16), brassMat);
    stem.position.y = 0.12;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.1, 16), brassMat);
    collar.position.y = 0.41;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.14, 16), brassMat);
    nozzle.position.y = 0.51;
    g.add(base, stem, collar, nozzle);
    addHitProxy(g, new THREE.CylinderGeometry(0.24, 0.24, 1.15, 12), 0.01);
    registerPart('valve', g, new THREE.Vector3(0.68, 2.65, 0));
  }

  // 4. Valve Return Spring (coaxial around narrow valve stem at X = +0.68)
  {
    const g = new THREE.Group();
    const spring = createHelicalSpring(0.135, 0.42, 5, 0.024, makeMaterials.steel());
    g.add(spring);
    addHitProxy(g, new THREE.CylinderGeometry(0.22, 0.22, 0.52, 12), 0);
    registerPart('valveSpring', g, new THREE.Vector3(0.68, 2.74, 0));
  }

  // 5. Gas Actuator Lever (split U-yoke bypassing central flint tube at X=0, engaging valve at X=+0.68)
  {
    const g = new THREE.Group();
    const leverMat = makeMaterials.lever();
    const thumbPad = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.24, 0.68), leverMat);
    thumbPad.position.set(-0.72, 0.02, 0);

    for (const zSign of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.11), leverMat);
      rail.position.set(0.02, -0.02, zSign * 0.25);
      g.add(rail);
    }

    for (const zSign of [-1, 1]) {
      const tine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.12), leverMat);
      tine.position.set(0.62, 0.26, zSign * 0.14);
      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.11), leverMat);
      riser.position.set(0.48, 0.12, zSign * 0.20);
      g.add(tine, riser);
    }

    addHitProxy(g, new THREE.BoxGeometry(1.75, 0.44, 0.68), 0.08, -0.12);
    registerPart('lever', g, new THREE.Vector3(0.0, 2.65, 0));
  }

  // 6. Flint Tension Spring (central vertical well X=0, root Y in [-0.30, +2.33])
  {
    const g = new THREE.Group();
    const spring = createHelicalSpring(0.095, 2.35, 18, 0.022, makeMaterials.darkSteel());
    spring.position.y = -0.12;
    const follower = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.22, 14), makeMaterials.brass());
    follower.position.y = 1.15;
    g.add(spring, follower);
    addHitProxy(g, new THREE.CylinderGeometry(0.20, 0.20, 2.55, 10), 0.0);
    registerPart('flintSpring', g, new THREE.Vector3(0.0, 1.06, 0));
  }

  // 7. Ferrocerium Flint Pellet (X=0, root Y in [2.335, 2.785], kissing spark wheel teeth at 2.785)
  {
    const g = new THREE.Group();
    const pellet = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.45, 16), makeMaterials.flint());
    g.add(pellet);
    addHitProxy(g, new THREE.CylinderGeometry(0.18, 0.18, 0.55, 10), 0);
    registerPart('flint', g, new THREE.Vector3(0.0, 2.56, 0));
  }

  // 8. Serrated Spark Wheel (X=0, root Y=3.24, outer radius 0.455 -> bottom at 2.785)
  {
    const g = new THREE.Group();
    const steelMat = makeMaterials.steel();
    const darkMat = makeMaterials.darkSteel();

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.50, 24), steelMat);
    wheel.rotation.x = Math.PI / 2;
    g.add(wheel);

    const toothGeom = new THREE.BoxGeometry(0.055, 0.055, 0.505);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeom, darkMat);
      tooth.position.set(Math.cos(a) * 0.425, Math.sin(a) * 0.425, 0);
      tooth.rotation.z = a;
      g.add(tooth);
    }

    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.90, 12), darkMat);
    axle.rotation.x = Math.PI / 2;
    g.add(axle);

    registerPart('sparkWheel', g, new THREE.Vector3(0.0, 3.24, 0));
  }

  // 9. Child Guard® Safety Band (sits over TOP arc of spark wheel: theta centered at PI -> +Y after rotateX(PI/2))
  {
    const g = new THREE.Group();
    const arcGeom = new THREE.CylinderGeometry(
      0.495,
      0.495,
      0.22,
      24,
      1,
      true,
      Math.PI * 0.52,
      Math.PI * 0.96
    );
    arcGeom.rotateX(Math.PI / 2);
    const bandMat = makeMaterials.steel();
    bandMat.side = THREE.DoubleSide;
    const band = new THREE.Mesh(arcGeom, bandMat);
    g.add(band);
    addHitProxy(g, new THREE.BoxGeometry(1.0, 0.58, 0.36), 0.25);
    registerPart('childGuard', g, new THREE.Vector3(0.0, 3.24, 0));
  }

  // 10. Perforated Metal Windshield (burner side X in [+0.36, +1.18], root Y in [+2.40, +4.10])
  {
    const g = createWindshieldGroup(makeMaterials.steel(), makeMaterials.darkSteel());
    registerPart('windshield', g, new THREE.Vector3(0.76, 3.25, 0));
  }

  return { root, parts, tetherGroup };
}
