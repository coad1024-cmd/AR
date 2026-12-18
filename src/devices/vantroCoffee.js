import * as THREE from 'three';
import { createAssemblyHelpers, createHelicalCoil } from './partUtils.js';

export const VANTRO_PARTS = [
  {
    id: 'touchPanel',
    name: 'Touch Control Panel (UI PCB)',
    code: 'VNT-01',
    material: 'Tempered Glass / Capacitive PCB',
    dimensions: '185 mm × 58 mm × 6 mm',
    functionDesc: 'Front capacitive touch interface + UI PCB (TTP226 IC, 560 Ω ESD resistors, 22 pF tuning caps). Drill down to inspect board.',
    safetyNote: 'IPX4 splash-sealed bezel; auto-standby after 25 min.',
    explodeOffset: [0.3, 1.4, 2.7],
    subsystemId: 'vantro-touch-pcb',
  },
  {
    id: 'cupWarmer',
    name: 'Cup Warmer Tray',
    code: 'VNT-02',
    material: 'Brushed 304 Stainless Steel',
    dimensions: '205 mm × 170 mm × 12 mm',
    functionDesc: 'Passive heated top deck utilizing waste heat from the 1500W thermoblock to pre-warm ceramic espresso cups.',
    safetyNote: 'Surface reaches ~45–55 °C during operation.',
    explodeOffset: [0.0, 2.5, -0.4],
  },
  {
    id: 'waterTank',
    name: '1.8L Detachable Water Tank',
    code: 'VNT-03',
    material: 'BPA-Free Smoked Polycarbonate',
    dimensions: '195 mm × 248 mm × 88 mm (1.8 L)',
    functionDesc: 'Rear-mounted removable water reservoir with bottom spring check-valve feeding the Hall flowmeter and 20-bar pump.',
    safetyNote: 'Fill with filtered low-mineral water below MAX line.',
    explodeOffset: [2.5, 1.7, -2.2],
  },
  {
    id: 'chassis',
    name: 'Stainless Steel Main Housing',
    code: 'VNT-04',
    material: 'Brushed Stainless Steel & ABS Frame',
    dimensions: '220 mm × 290 mm × 240 mm',
    functionDesc: 'Structural outer enclosure housing the Main PCB, thermoblock, 20-bar pump, 3-way solenoid, and hydraulic tubing.',
    safetyNote: 'Grounded 3-pin chassis (1500W, 220–240V~ / 50Hz).',
    explodeOffset: [-0.3, -0.1, -1.9],
  },
  {
    id: 'mainPcb',
    name: 'Main Power & Control PCB (23 Parts)',
    code: 'VNT-05',
    material: 'FR-4 2-Layer · BTA16 Triac / Relay / MCU',
    dimensions: '115 mm × 75 mm × 22 mm',
    functionDesc: '[CLASS-REF] Houses HV AC input, X2 cap + bleeder R1, SMPS buck IC, 3.3V LDO, LQFP MCU, MOC3063 opto, BTA16 triac, and pump relay. Drill down for resistors/caps.',
    safetyNote: '4.0 mm HV/LV creepage isolation slot; T10AL fuse protected.',
    explodeOffset: [-2.8, 1.2, 0.3],
    subsystemId: 'vantro-main-pcb',
  },
  {
    id: 'thermoblock',
    name: '1500W Thermoblock Heater (7 Parts)',
    code: 'VNT-06',
    material: 'Die-Cast Aluminum + 304 SS Coil + NTC',
    dimensions: '72 mm × 58 mm × 62 mm (1500 W)',
    functionDesc: 'Rapid flash-heating block with 35.3 Ω calrod heater, 100 kΩ NTC thermistor, and dual Klixon cutouts. Drill down to explode.',
    safetyNote: 'Dual thermal fuse protection (165°C / 192°C).',
    explodeOffset: [-3.7, 0.0, 0.9],
    subsystemId: 'vantro-thermoblock',
  },
  {
    id: 'pump',
    name: '20-Bar Pump & Flowmeter (8 Parts)',
    code: 'VNT-07',
    material: 'Copper Solenoid / 1N4007 / Brass / Hall Meter',
    dimensions: '54 mm × 54 mm × 115 mm (20 Bar)',
    functionDesc: 'Electromagnetic oscillating piston pump + 1N4007 diode + OPV + turbine flowmeter. Drill down for internal breakdown.',
    safetyNote: 'Includes internal thermal overload protector and EPDM dampers.',
    explodeOffset: [2.2, -1.7, 0.6],
    subsystemId: 'vantro-pump',
  },
  {
    id: 'solenoidValve',
    name: '3-Way Brew Solenoid & OPV Manifold',
    code: 'VNT-08',
    material: 'Brass Valve Body + 230VAC Encapsulated Coil',
    dimensions: '38 × 32 × 52 mm · 3-Port Vent',
    functionDesc: '[CLASS-REF] Switches pressurized brew water to group head during extraction, then vents residual 9-bar puck pressure down to drip tray.',
    safetyNote: 'Prevents portafilter "coffee sneeze" on unlock.',
    explodeOffset: [1.5, 0.5, 1.7],
  },
  {
    id: 'plumbingHarness',
    name: 'PTFE Hydraulics & AC/DC Wiring Harness',
    code: 'VNT-09',
    material: 'Braided PTFE (20-Bar) + Silicone + 16AWG Wires',
    dimensions: 'Ø 4/6 mm Pressure Lines + JST/Spade Loom',
    functionDesc: '[CLASS-REF] Connects water tank → flowmeter → 20-bar pump → thermoblock → 3-way solenoid → group head, plus power/NTC/UI harnesses.',
    safetyNote: 'High-temp PTFE rated >200 °C / 40 bar burst.',
    explodeOffset: [-3.8, -2.5, 1.5],
  },
  {
    id: 'groupHead',
    name: 'Group Head & Dispersion Screen',
    code: 'VNT-10',
    material: 'Machined Brass / Stainless Mesh / Silicone',
    dimensions: 'Ø 66 mm × 18 mm',
    functionDesc: 'Bayonet brew collar with stainless shower dispersion plate and silicone gasket that seals against the 51mm basket rim.',
    safetyNote: 'Clean shower screen and gasket regularly to maintain seal.',
    explodeOffset: [0, 0.3, 1.8],
  },
  {
    id: 'filterBasket',
    name: '51mm Stainless Filter Basket',
    code: 'VNT-11',
    material: '304 Stainless Steel',
    dimensions: 'Ø 51 mm × 24 mm (Dual-Wall / Single)',
    functionDesc: 'Precision perforated coffee basket (7 g single / 14–16 g double) seated inside the portafilter bowl.',
    safetyNote: 'Compatible with standard 51mm tampers and puck screens.',
    explodeOffset: [-1.1, -0.5, 2.7],
  },
  {
    id: 'portafilter',
    name: '51mm Double-Spout Portafilter',
    code: 'VNT-12',
    material: 'Chromed Brass & Bakelite Handle',
    dimensions: 'Ø 51 mm Cup · 205 mm Overall Length',
    functionDesc: 'Twin-ear bayonet filter holder with Y-diverter dual spouts for splitting single or double espresso shots.',
    safetyNote: 'Lock firmly to 6 o’clock before starting 20-bar brew.',
    explodeOffset: [0, -0.8, 2.9],
  },
  {
    id: 'steamKnob',
    name: 'Rotary Steam Control Dial',
    code: 'VNT-13',
    material: 'Anodized Aluminum & Brass Needle Valve',
    dimensions: 'Ø 38 mm × 34 mm',
    functionDesc: 'Side-mounted variable needle valve dial regulating dry steam flow from the thermoblock to the frothing wand.',
    safetyNote: 'Close completely after purging milk residue.',
    explodeOffset: [2.1, 1.2, 2.0],
  },
  {
    id: 'steamWand',
    name: 'Articulated Steam Wand',
    code: 'VNT-14',
    material: 'Stainless Steel Pipe + Silicone Sleeve',
    dimensions: 'Ø 8 mm × 145 mm',
    functionDesc: 'Swiveling steam lance with multi-hole frothing nozzle tip for microfoam texturing and hot water dispensing.',
    safetyNote: 'Grip only by the black silicone anti-burn sleeve.',
    explodeOffset: [2.3, 0.25, 2.2],
  },
  {
    id: 'dripTray',
    name: 'Removable Drip Tray & Grid',
    code: 'VNT-15',
    material: 'ABS Basin + Brushed Stainless Grid',
    dimensions: '198 mm × 26 mm × 108 mm',
    functionDesc: 'Slide-out front overflow basin with perforated metal cup platform and red float-level warning indicator.',
    safetyNote: 'Empty basin when the red float rises above the stainless grid.',
    explodeOffset: [0, -1.6, 2.2],
  },
];

function buildVantroCoffeeAssembly() {
  const { root, parts, tetherGroup, addHitProxy, registerPart } =
    createAssemblyHelpers(VANTRO_PARTS);

  const brushedSteel = () =>
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.82,
    });

  const darkTrim = () =>
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.42,
      metalness: 0.18,
    });

  const brassMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.26,
      metalness: 0.88,
    });

  const copperMat = () =>
    new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.3,
      metalness: 0.85,
    });

  // 1. Stainless Steel Main Housing
  {
    const g = new THREE.Group();
    const steel = brushedSteel();
    steel.transparent = true;
    steel.opacity = 0.88;
    const trim = darkTrim();

    const tower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.2, 3.2), steel);
    tower.position.set(0, -0.05, -0.45);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.55, 2.0), steel);
    canopy.position.set(0, 1.775, 2.15);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 5.6), trim);
    plinth.position.set(0, -2.725, 0.75);
    const splash = new THREE.Mesh(new THREE.BoxGeometry(4.1, 3.6, 0.12), steel);
    splash.position.set(0, -0.75, 1.18);

    g.add(tower, canopy, plinth, splash);
    registerPart('chassis', g, new THREE.Vector3(0, 0, 0));
  }

  // 2. 1.8L Detachable Rear Water Tank
  {
    const g = new THREE.Group();
    const tankMat = new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      roughness: 0.14,
      metalness: 0.05,
      transmission: 0.35,
      transparent: true,
      opacity: 0.62,
    });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.28,
      roughness: 0.1,
      transparent: true,
      opacity: 0.72,
    });

    const shell = new THREE.Mesh(new THREE.BoxGeometry(3.9, 4.9, 1.7), tankMat);
    const water = new THREE.Mesh(new THREE.BoxGeometry(3.55, 3.4, 1.38), waterMat);
    water.position.y = -0.55;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.14, 1.76), darkTrim());
    lid.position.y = 2.52;

    g.add(shell, water, lid);
    registerPart('waterTank', g, new THREE.Vector3(0, -0.05, -2.98));
  }

  // 3. Top Cup Warmer Tray
  {
    const g = new THREE.Group();
    const steel = brushedSteel();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.12, 3.4), steel);
    const rearRail = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.18, 0.08), steel);
    rearRail.position.set(0, 0.14, -1.66);
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 3.3), steel);
    leftRail.position.set(-2.01, 0.14, 0);
    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 3.3), steel);
    rightRail.position.set(2.01, 0.14, 0);
    g.add(plate, rearRail, leftRail, rightRail);
    registerPart('cupWarmer', g, new THREE.Vector3(0, 2.66, -0.25));
  }

  // 4. Touch Control Panel
  {
    const g = new THREE.Group();
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x090d16,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1.0,
    });
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(3.75, 1.12, 0.12), glassMat);
    g.add(bezel);

    const iconPositions = [-1.25, -0.62, 0.0, 0.62, 1.25];
    iconPositions.forEach((x, idx) => {
      const iconMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0xf59e0b : 0x38bdf8,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 20), iconMat);
      ring.position.set(x, 0.06, 0.07);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.02), iconMat);
      bar.position.set(x, -0.24, 0.07);
      g.add(ring, bar);
    });

    g.rotation.x = -0.14;
    registerPart('touchPanel', g, new THREE.Vector3(0, 1.82, 3.16));
  }

  // 5. Internal Main Power & Control PCB (miniature representation inside rear-left bay)
  {
    const g = new THREE.Group();
    const fr4 = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 1.5, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.45 })
    );
    const heatsink = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.55, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8 })
    );
    heatsink.position.set(0.22, 0.25, -0.35);
    const relay = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.35, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x0284c7 })
    );
    relay.position.set(0.22, -0.25, 0.25);
    const x2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.25, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xeab308 })
    );
    x2.position.set(0.18, 0.3, 0.55);
    g.add(fr4, heatsink, relay, x2);
    addHitProxy(g, new THREE.BoxGeometry(0.55, 1.65, 2.3), 0.1, 0, 0);
    registerPart('mainPcb', g, new THREE.Vector3(-1.55, 1.15, -0.55));
  }

  // 6. Internal 1500W Thermoblock Heater
  {
    const g = new THREE.Group();
    const aluMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.38,
      metalness: 0.78,
    });
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.1, 1.25), aluMat);
    const coil = createHelicalCoil(0.45, 0.95, 4, 0.065, copperMat());
    coil.position.y = 0.05;
    const inlet = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.45, 12), brassMat());
    inlet.position.set(0.55, 0.65, 0);
    g.add(block, coil, inlet);
    registerPart('thermoblock', g, new THREE.Vector3(-0.65, 0.35, 0.25));
  }

  // 7. Internal 20-Bar Vibration Pump
  {
    const g = new THREE.Group();
    const bobbin = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.95, 20), copperMat());
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.65, 16), brushedSteel());
    const outlet = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.38, 14), brassMat());
    outlet.position.y = 0.95;
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.95), darkTrim());
    cradle.position.y = -0.65;
    g.add(bobbin, barrel, outlet, cradle);
    registerPart('pump', g, new THREE.Vector3(0.85, -1.2, -0.35));
  }

  // 8. 3-Way Brew Solenoid Valve
  {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.55), brassMat());
    const coilBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.52, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
    );
    coilBox.position.y = 0.46;
    g.add(body, coilBox);
    registerPart('solenoidValve', g, new THREE.Vector3(0.65, 0.85, 0.95));
  }

  // 9. PTFE Hydraulic Tubing & AC/DC Wiring Loom
  {
    const g = new THREE.Group();
    const ptfeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });

    const pumpToBlock = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.85, -0.25, -0.35),
      new THREE.Vector3(0.45, 0.35, -0.15),
      new THREE.Vector3(-0.15, 0.85, 0.25),
    ]);
    const blockToGroup = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.55, 0.95, 0.55),
      new THREE.Vector3(0.35, 0.95, 1.05),
      new THREE.Vector3(0, 1.05, 2.25),
    ]);
    const harness = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.4, 0.65, -0.35),
      new THREE.Vector3(-0.75, 1.45, 0.75),
      new THREE.Vector3(0, 1.75, 2.85),
    ]);

    g.add(
      new THREE.Mesh(new THREE.TubeGeometry(pumpToBlock, 20, 0.06, 8, false), ptfeMat),
      new THREE.Mesh(new THREE.TubeGeometry(blockToGroup, 20, 0.06, 8, false), ptfeMat),
      new THREE.Mesh(new THREE.TubeGeometry(harness, 20, 0.045, 8, false), wireMat)
    );
    addHitProxy(g, new THREE.BoxGeometry(1.1, 0.9, 1.1), 0.1, 0.7, 0.4);
    registerPart('plumbingHarness', g, new THREE.Vector3(0, 0, 0));
  }

  // 10. Group Head & Dispersion Screen
  {
    const g = new THREE.Group();
    const steel = brushedSteel();
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.64, 0.28, 28), steel);
    const screen = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.05, 24), steel);
    screen.position.y = -0.14;
    const gasket = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.045, 10, 28), darkTrim());
    gasket.rotation.x = Math.PI / 2;
    gasket.position.y = -0.13;
    g.add(collar, screen, gasket);
    registerPart('groupHead', g, new THREE.Vector3(0, 0.92, 2.35));
  }

  // 11. 51mm Stainless Filter Basket
  {
    const g = new THREE.Group();
    const steel = brushedSteel();
    steel.side = THREE.DoubleSide;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.47, 0.46, 28, 1, true), steel);
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.03, 28), steel);
    bottom.position.y = -0.22;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.035, 8, 28), steel);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.22;
    g.add(cup, bottom, rim);
    addHitProxy(g, new THREE.CylinderGeometry(0.54, 0.50, 0.50, 14), 0, 0, 0);
    registerPart('filterBasket', g, new THREE.Vector3(0, 0.58, 2.35));
  }

  // 12. 51mm Double-Spout Portafilter
  {
    const g = new THREE.Group();
    const chrome = brushedSteel();
    const handleMat = darkTrim();

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.52, 0.52, 28), chrome);
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.22), chrome);
    earL.position.set(-0.62, 0.12, 0);
    const earR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.22), chrome);
    earR.position.set(0.62, 0.12, 0);

    const spoutStem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.22, 14), chrome);
    spoutStem.position.y = -0.34;
    const spoutCross = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.48, 12), chrome);
    spoutCross.rotation.z = Math.PI / 2;
    spoutCross.position.y = -0.44;
    const tipL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.14, 10), chrome);
    tipL.position.set(-0.20, -0.50, 0);
    const tipR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.14, 10), chrome);
    tipR.position.set(0.20, -0.50, 0);

    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.55, 14), chrome);
    shank.rotation.x = Math.PI / 2;
    shank.position.set(0, -0.02, 0.78);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 1.45, 18), handleMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, -0.04, 1.72);

    g.add(bowl, earL, earR, spoutStem, spoutCross, tipL, tipR, shank, handle);
    addHitProxy(g, new THREE.BoxGeometry(1.25, 0.80, 2.95), 0, -0.05, 0.95);
    registerPart('portafilter', g, new THREE.Vector3(0, 0.44, 2.35));
  }

  // 13. Rotary Steam Control Dial
  {
    const g = new THREE.Group();
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.30, 24), darkTrim());
    dial.rotation.z = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 8, 24), brushedSteel());
    ring.rotation.y = Math.PI / 2;
    ring.position.x = 0.06;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.48, 12), brassMat());
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = -0.28;
    g.add(dial, ring, shaft);
    registerPart('steamKnob', g, new THREE.Vector3(2.30, 1.78, 1.95));
  }

  // 14. Articulated Steam Wand
  {
    const g = new THREE.Group();
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.85, 0),
      new THREE.Vector3(0.16, 0.45, 0.12),
      new THREE.Vector3(0.24, -0.25, 0.25),
      new THREE.Vector3(0.30, -0.88, 0.38),
    ]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 24, 0.065, 12, false), brushedSteel());
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.48, 14), darkTrim());
    sleeve.position.set(0.18, 0.25, 0.15);
    sleeve.rotation.z = 0.18;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.20, 14), brushedSteel());
    tip.position.set(0.30, -0.94, 0.40);
    g.add(pipe, sleeve, tip);
    addHitProxy(g, new THREE.BoxGeometry(0.55, 1.95, 0.65), 0.15, -0.05, 0.20);
    registerPart('steamWand', g, new THREE.Vector3(1.75, 0.15, 2.05));
  }

  // 15. Removable Drip Tray & Stainless Grid
  {
    const g = new THREE.Group();
    const basin = new THREE.Mesh(new THREE.BoxGeometry(3.95, 0.42, 2.15), darkTrim());
    const grid = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.06, 2.02), brushedSteel());
    grid.position.y = 0.23;

    const slotMat = darkTrim();
    for (let i = -3; i <= 3; i++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.07, 0.08), slotMat);
      slot.position.set(0, 0.235, i * 0.24);
      g.add(slot);
    }
    const floatPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 })
    );
    floatPin.position.set(-1.55, 0.28, 0.72);

    g.add(basin, grid, floatPin);
    registerPart('dripTray', g, new THREE.Vector3(0, -2.35, 2.45));
  }

  return { root, parts, tetherGroup };
}

export const VANTRO_COFFEE_DEVICE = {
  id: 'vantro-x1',
  shortLabel: 'Vantro X1 Espresso',
  title: 'VANTRO X1 TOUCH',
  badge: '20-BAR',
  telemetry: [
    { label: 'DIM', value: '390 × 220 × 290 mm' },
    { label: 'MASS', value: '9.6 kg (1500W)' },
    { label: 'TANK', value: '1.8 L Detachable' },
    { label: 'BREW', value: '20-Bar / 51 mm' },
  ],
  defaultSummary: {
    title: 'Vantro X1 Touch Espresso Machine',
    material: 'Brushed Stainless Steel / Brass / FR-4 PCB',
    dimensions: '390 × 220 × 290 mm',
    desc: 'Full internal architecture: 1500W thermoblock, 20-bar pump, 3-way solenoid, PTFE hydraulics, and Main Control PCB. Click a subsystem to inspect down to resistors & capacitors.',
    safety: '1500W Thermoblock · 20-Bar Pump · Drill-Down PCB Teardown Ready',
  },
  cameraPos: [0.35, 1.0, 20.0],
  rootRotation: [0.06, -0.38, 0],
  parts: VANTRO_PARTS,
  buildAssembly: buildVantroCoffeeAssembly,
};
