import * as THREE from 'three';

const EIA_COLORS = {
  black: 0x111827,
  brown: 0x78350f,
  red: 0xdc2626,
  orange: 0xf97316,
  yellow: 0xfacc15,
  green: 0x16a34a,
  blue: 0x2563eb,
  violet: 0x9333ea,
  gray: 0x6b7280,
  white: 0xf8fafc,
  gold: 0xd97706,
};

function tinnedMetal() {
  return new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.25,
    metalness: 0.9,
  });
}

function blackEpoxy() {
  return new THREE.MeshStandardMaterial({
    color: 0x141820,
    roughness: 0.55,
    metalness: 0.1,
  });
}

/**
 * Through-hole axial resistor with 4-band EIA color coding and bent leads.
 * Oriented along X axis, sitting cleanly on PCB surface (y = 0 at PCB top).
 */
export function createAxialResistor(bands = ['brown', 'black', 'orange', 'gold'], scale = 1.0) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xd6b88d,
    roughness: 0.45,
    metalness: 0.05,
  });
  const metal = tinnedMetal();

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.11 * scale, 0.52 * scale, 16),
    bodyMat
  );
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.16 * scale;
  g.add(body);

  // End bulbs
  for (const xSign of [-1, 1]) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125 * scale, 0.125 * scale, 0.1 * scale, 16),
      bodyMat
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.set(xSign * 0.23 * scale, 0.16 * scale, 0);
    g.add(cap);

    // Bent axial lead down into PCB pad
    const horiz = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022 * scale, 0.022 * scale, 0.18 * scale, 8),
      metal
    );
    horiz.rotation.z = Math.PI / 2;
    horiz.position.set(xSign * 0.36 * scale, 0.16 * scale, 0);
    const vert = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022 * scale, 0.022 * scale, 0.18 * scale, 8),
      metal
    );
    vert.position.set(xSign * 0.44 * scale, 0.07 * scale, 0);
    g.add(horiz, vert);
  }

  // 4 EIA color bands
  const bandOffsets = [-0.13, -0.04, 0.05, 0.15];
  bands.forEach((name, idx) => {
    const bandMat = new THREE.MeshStandardMaterial({
      color: EIA_COLORS[name] ?? 0x111827,
      roughness: 0.4,
    });
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.114 * scale, 0.114 * scale, 0.045 * scale, 16),
      bandMat
    );
    band.rotation.z = Math.PI / 2;
    band.position.set(bandOffsets[idx] * scale, 0.16 * scale, 0);
    g.add(band);
  });

  return g;
}

/**
 * SMD chip resistor or MLCC ceramic capacitor (0603 / 0805 / 1206).
 */
export function createSmdChip(kind = 'mlcc', width = 0.26, depth = 0.14, height = 0.11) {
  const g = new THREE.Group();
  const metal = tinnedMetal();
  const bodyColor = kind === 'resistor' ? 0x111827 : 0xb88655;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.64, height, depth),
    new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.38, metalness: 0.1 })
  );
  body.position.y = height * 0.5;
  g.add(body);

  for (const xSign of [-1, 1]) {
    const term = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.20, height * 1.02, depth * 1.02),
      metal
    );
    term.position.set(xSign * width * 0.41, height * 0.5, 0);
    g.add(term);
  }
  return g;
}

/**
 * Radial aluminum electrolytic capacitor with top score mark and polarity stripe.
 */
export function createElectrolyticCap(radius = 0.32, height = 0.72, sleeveColor = 0x1d4ed8) {
  const g = new THREE.Group();
  const metal = tinnedMetal();
  const can = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 24),
    new THREE.MeshStandardMaterial({ color: sleeveColor, roughness: 0.32, metalness: 0.2 })
  );
  can.position.y = height * 0.5 + 0.04;
  const topDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, 0.02, 24),
    metal
  );
  topDisc.position.y = height + 0.042;
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 0.35, height * 0.88, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  );
  stripe.position.set(0, height * 0.5 + 0.04, radius * 0.96);

  g.add(can, topDisc, stripe);
  for (const xSign of [-1, 1]) {
    const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), metal);
    lead.position.set(xSign * radius * 0.42, 0.02, 0);
    g.add(lead);
  }
  return g;
}

/**
 * Yellow polypropylene X2 safety film box capacitor.
 */
export function createBoxFilmCap(w = 0.65, h = 0.48, d = 0.32, color = 0xeab308) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.05 })
  );
  box.position.y = h * 0.5 + 0.05;
  g.add(box);
  const metal = tinnedMetal();
  for (const xSign of [-1, 1]) {
    const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8), metal);
    lead.position.set(xSign * w * 0.36, 0.03, 0);
    g.add(lead);
  }
  return g;
}

/**
 * DIP IC package (optocoupler, SMPS buck IC) with dual-inline legs.
 */
export function createDipIc(pinPairs = 3, bodyLen = 0.55, bodyWidth = 0.42) {
  const g = new THREE.Group();
  const epoxy = blackEpoxy();
  const metal = tinnedMetal();
  const body = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, 0.20, bodyWidth), epoxy);
  body.position.y = 0.18;
  const dot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
  );
  dot.position.set(-bodyLen * 0.34, 0.285, bodyWidth * 0.28);
  g.add(body, dot);

  for (let i = 0; i < pinPairs; i++) {
    const x =
      pinPairs === 1 ? 0 : -bodyLen * 0.36 + (i / (pinPairs - 1)) * bodyLen * 0.72;
    for (const zSign of [-1, 1]) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.03), metal);
      pin.position.set(x, 0.09, zSign * (bodyWidth * 0.52));
      g.add(pin);
    }
  }
  return g;
}

/**
 * LQFP quad flat pack microcontroller with gull-wing pins on all 4 sides.
 */
export function createLqfpMcu(size = 0.78, pinsPerSide = 8) {
  const g = new THREE.Group();
  const epoxy = blackEpoxy();
  const metal = tinnedMetal();
  const body = new THREE.Mesh(new THREE.BoxGeometry(size, 0.12, size), epoxy);
  body.position.y = 0.09;
  const dot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.015, 12),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
  );
  dot.position.set(-size * 0.35, 0.155, -size * 0.35);
  g.add(body, dot);

  const span = size * 0.78;
  for (let i = 0; i < pinsPerSide; i++) {
    const pos = -span * 0.5 + (i / (pinsPerSide - 1)) * span;
    for (const s of [-1, 1]) {
      const pX = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, 0.11), metal);
      pX.position.set(pos, 0.04, s * (size * 0.55));
      const pZ = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.035), metal);
      pZ.position.set(s * (size * 0.55), 0.04, pos);
      g.add(pX, pZ);
    }
  }
  return g;
}

/**
 * TO-220 Triac with aluminum finned heatsink.
 */
export function createTo220Triac() {
  const g = new THREE.Group();
  const metal = tinnedMetal();
  const epoxy = blackEpoxy();

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.24), epoxy);
  body.position.set(0, 0.48, 0.04);
  const tab = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.08), metal);
  tab.position.set(0, 0.88, -0.04);

  // Finned anodized heatsink behind tab
  const hsMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.35,
    metalness: 0.85,
  });
  const hsBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.14), hsMat);
  hsBase.position.set(0, 0.65, -0.16);
  g.add(body, tab, hsBase);

  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.15, 0.36), hsMat);
    fin.position.set(i * 0.21, 0.65, -0.34);
    g.add(fin);
  }

  for (const xOff of [-0.16, 0, 0.16]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.03), metal);
    leg.position.set(xOff, 0.12, 0.04);
    g.add(leg);
  }
  return g;
}
