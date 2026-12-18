import * as THREE from 'three';
import { createAssemblyHelpers, createHelicalCoil } from './partUtils.js';
import {
  createAxialResistor,
  createBoxFilmCap,
  createDipIc,
  createElectrolyticCap,
  createLqfpMcu,
  createSmdChip,
  createTo220Triac,
} from './electronicsUtils.js';

/* ============================================================================
 * 1. MAIN POWER & CONTROL PCB (Class-Reference 230V/1500W Thermoblock Topology)
 * ============================================================================ */
export const MAIN_PCB_PARTS = [
  {
    id: 'pcb-fr4',
    name: 'FR-4 2-Layer PCB Substrate',
    code: 'PCB-01',
    material: 'FR-4 Fiberglass / 1 oz Copper / HASL',
    dimensions: '115 mm × 75 mm × 1.6 mm',
    functionDesc: '[CLASS-REF] Double-sided control board with milled high-voltage creepage isolation slot separating 230VAC mains from 5V/3.3V logic.',
    safetyNote: '4.0 mm creepage slot between MOC3063 / AC traces and MCU.',
    explodeOffset: [0, -1.6, 0],
  },
  {
    id: 'ac-term',
    name: 'J1/J2 · AC Mains Terminal Block',
    code: 'CON-01',
    material: '6.3 mm Brass Spade Tabs / PA66',
    dimensions: '250 VAC · 16 A Rated (L / N / PE)',
    functionDesc: '[CLASS-REF] High-current Quick-Connect spade terminals feeding Line, Neutral, and Earth to thermoblock & pump power buses.',
    safetyNote: 'Insulated shrouds required for Class I grounding.',
    explodeOffset: [-0.6, 1.8, -0.5],
  },
  {
    id: 'f1-fuse',
    name: 'F1 · Mains Cartridge Fuse (T10AL)',
    code: 'PRT-01',
    material: 'Ceramic Tube / Silver-Plated Caps',
    dimensions: '5 × 20 mm · 10 A Slow-Blow 250V',
    functionDesc: '[CLASS-REF] Primary overcurrent protection protecting the 1500W heater line and SMPS input against short-circuit faults.',
    safetyNote: 'Time-lag characteristic tolerates pump/heater inrush.',
    explodeOffset: [-0.8, 1.3, -0.1],
  },
  {
    id: 'rv1-mov',
    name: 'RV1 · Surge Varistor (14D471K)',
    code: 'PRT-02',
    material: 'Zinc Oxide Ceramic Disc',
    dimensions: 'Ø 14 mm · 300 VAC RMS / 470 V Clamp',
    functionDesc: '[CLASS-REF] Clamps grid lightning transients and inductive switching surges across Line and Neutral after F1.',
    safetyNote: 'Paired downstream of F1 so sustained clamping blows fuse safely.',
    explodeOffset: [-0.7, 2.1, 0.2],
  },
  {
    id: 'cx1-x2',
    name: 'CX1 · X2 Safety Film Cap (0.22 µF)',
    code: 'CAP-01',
    material: 'Metallized Polypropylene (MKP)',
    dimensions: '18 × 12 × 7 mm · 0.22 µF 275VAC X2',
    functionDesc: '[CLASS-REF] Differential-mode EMI filter capacitor across AC mains suppressing triac/pump switching noise.',
    safetyNote: 'IEC 60384-14 Class X2 self-healing safety rated.',
    explodeOffset: [-0.7, 1.3, 0.4],
  },
  {
    id: 'r1-bleed',
    name: 'R1 · X2 Bleeder Resistor (470 kΩ)',
    code: 'RES-01',
    material: 'Metal Film 0.5 W (Yellow-Violet-Yellow-Gold)',
    dimensions: 'Ø 3.2 × 9.0 mm · 470 kΩ ±5% 400V',
    functionDesc: '[CLASS-REF] Wired directly in parallel with CX1 to safely discharge stored mains voltage within <1 s after unplugging.',
    safetyNote: 'Prevents shock hazard on AC plug prongs.',
    explodeOffset: [-0.4, 2.1, 0.6],
  },
  {
    id: 'd1-bridge',
    name: 'D1 · Bridge Rectifier (MB10F / KBP206)',
    code: 'SEM-01',
    material: 'Silicon Diode Array / Epoxy',
    dimensions: '600 V · 2 A Full-Wave Bridge',
    functionDesc: '[CLASS-REF] Converts 230 VAC mains into ~325 VDC raw primary bus feeding the offline SMPS buck regulator.',
    safetyNote: 'Rated 600V+ PIV for 230VAC nominal + grid spikes.',
    explodeOffset: [-0.3, 2.3, -0.5],
  },
  {
    id: 'c1-bulk',
    name: 'C1 · HV Bulk Electrolytic Cap (10 µF 400V)',
    code: 'CAP-02',
    material: 'Aluminum Electrolytic (105 °C)',
    dimensions: 'Ø 10 × 16 mm · 10 µF 400 VDC',
    functionDesc: '[CLASS-REF] Smooths rectified ~325 VDC high-voltage rail before the offline buck converter IC U1.',
    safetyNote: '105 °C high-temp rating due to proximity to heated boiler bay.',
    explodeOffset: [-0.1, 1.7, -0.5],
  },
  {
    id: 'u1-smps',
    name: 'U1 · Offline Buck IC (LNK304 / VIPer)',
    code: 'IC-01',
    material: 'High-Voltage MOSFET + PWM Controller',
    dimensions: 'DIP-8 · 700V Integrated Switch',
    functionDesc: '[CLASS-REF] Steps ~325 VDC down to regulated +5 VDC logic & relay supply rail via inductor L1.',
    safetyNote: 'Built-in thermal shutdown and auto-restart overload protection.',
    explodeOffset: [0.2, 2.8, -0.5],
  },
  {
    id: 'l1-choke',
    name: 'L1 · SMPS Buck Inductor (1.0 mH)',
    code: 'IND-01',
    material: 'Ferrite Drum Core / Copper Winding',
    dimensions: 'Ø 8 × 10 mm · 1.0 mH 280 mA',
    functionDesc: '[CLASS-REF] Energy-storage choke smoothing high-frequency switching pulses from U1 into steady +5 VDC.',
    safetyNote: 'Shielded ferrite minimizes radiated EMI near touch traces.',
    explodeOffset: [0.4, 2.75, -0.5],
  },
  {
    id: 'c2-5v',
    name: 'C2 · 5V Filter Electrolytic Cap (470 µF 16V)',
    code: 'CAP-03',
    material: 'Low-ESR Aluminum Electrolytic',
    dimensions: 'Ø 8 × 12 mm · 470 µF 16 VDC',
    functionDesc: '[CLASS-REF] Output reservoir smoothing the +5 VDC rail powering the pump relay coil K1 and 3.3V regulator U2.',
    safetyNote: 'Low-ESR keeps relay coil transients off logic rail.',
    explodeOffset: [0.7, 2.2, -0.4],
  },
  {
    id: 'u2-ldo',
    name: 'U2 · 3.3V LDO Regulator (AMS1117-3.3)',
    code: 'IC-02',
    material: 'SOT-223 Silicon Linear Regulator',
    dimensions: '6.5 × 3.5 mm · 5V → 3.3V (800 mA)',
    functionDesc: '[CLASS-REF] Generates ultra-clean 3.3 VDC reference rail for the MCU ADC (NTC accuracy) and capacitive touch controller.',
    safetyNote: 'Tight ±1% line/load regulation stabilizes temperature readout.',
    explodeOffset: [0.8, 2.2, -0.1],
  },
  {
    id: 'c3-mlcc',
    name: 'C3–C6 · 100 nF MLCC Decoupling Bank',
    code: 'CAP-04',
    material: '0805 X7R Multilayer Ceramic (×4)',
    dimensions: '2.0 × 1.25 mm · 100 nF 50V',
    functionDesc: '[CLASS-REF] Bypass capacitors placed across MCU VDD/VSS and LDO pins to shunt high-frequency digital switching noise.',
    safetyNote: 'X7R dielectric preserves capacitance across ambient heat.',
    explodeOffset: [0.8, 1.2, 0.2],
  },
  {
    id: 'u3-mcu',
    name: 'U3 · Main Control Microcontroller (LQFP-32)',
    code: 'IC-03',
    material: '32-Pin LQFP CMOS Microcontroller',
    dimensions: '7 × 7 × 1.4 mm · 3.3V Logic',
    functionDesc: '[CLASS-REF] Runs PID thermoblock loop via NTC ADC, counts flowmeter pulses, reads touch UI, and sequences 20-bar brew/steam.',
    safetyNote: 'Internal watchdog timer disables heater & pump on firmware hang.',
    explodeOffset: [0.3, 1.5, 0.2],
  },
  {
    id: 'y1-xtal',
    name: 'Y1 · 8.000 MHz Quartz Crystal',
    code: 'OSC-01',
    material: 'AT-Cut Quartz Resonator / HC-49S',
    dimensions: '11 × 4.6 mm · 8.000 MHz ±20 ppm',
    functionDesc: '[CLASS-REF] Provides precision clock timing for shot extraction duration, pre-infusion timer, and serial UI comms.',
    safetyNote: 'Loaded with twin 22 pF ceramic caps to ground.',
    explodeOffset: [0.3, 0.9, 0.5],
  },
  {
    id: 'u4-opto',
    name: 'U4 · Zero-Cross Optotriac (MOC3063M)',
    code: 'IC-04',
    material: 'GaAs IR LED + Phototriac (DIP-6)',
    dimensions: '7.62 mm Pitch · 5 kV RMS Isolation',
    functionDesc: '[CLASS-REF] Optically isolates MCU GPIO from 230VAC heater triac and triggers strictly at AC zero-crossings to curb EMI.',
    safetyNote: 'Spans the PCB isolation milled slot.',
    explodeOffset: [0.05, 1.3, 0.05],
  },
  {
    id: 'r2-gate',
    name: 'R2 / R3 · Opto & Triac Gate Resistors',
    code: 'RES-02',
    material: '0.25W Axial Resistors (330 Ω + 390 Ω)',
    dimensions: 'R2: 330 Ω (Opto LED) · R3: 390 Ω (Gate)',
    functionDesc: '[CLASS-REF] R2 sets ~6 mA opto-LED forward current from 3.3V MCU; R3 limits peak AC gate trigger current into Q1.',
    safetyNote: 'Includes 1 kΩ gate-MT1 bleed resistor for noise immunity.',
    explodeOffset: [-0.2, 2.2, 0.3],
  },
  {
    id: 'q1-triac',
    name: 'Q1 · 1500W Heater Power Triac (BTA16-600B)',
    code: 'SEM-02',
    material: 'TO-220 Isolated Tab + Anodized Heatsink',
    dimensions: '16 A · 600 V Bidirectional Thyristor',
    functionDesc: '[CLASS-REF] Switches the ~6.5 A (1500W @ 230V) thermoblock heater under PID control for 92°C brew and 135°C steam.',
    safetyNote: 'Insulated tab package + finned aluminum heatsink dissipates ~7W.',
    explodeOffset: [-0.3, 1.2, -0.2],
  },
  {
    id: 'snubber',
    name: 'R4 / C7 · RC Snubber Network (47 Ω + 100 nF)',
    code: 'SNB-01',
    material: 'R4: 47 Ω 1W Metal Oxide · C7: 100 nF 400V',
    dimensions: 'RC dv/dt Suppression Network',
    functionDesc: '[CLASS-REF] Shunted across Q1 MT1–MT2 terminals to prevent false dv/dt self-triggering during mains surges.',
    safetyNote: '1W surge-rated resistor prevents pulse burnout.',
    explodeOffset: [-0.4, 1.3, 0.1],
  },
  {
    id: 'k1-relay',
    name: 'K1 · 20-Bar Pump Power Relay (5VDC / 10A)',
    code: 'RLY-01',
    material: 'SPDT Electromagnetic Relay (SRD-05VDC)',
    dimensions: '19 × 15.5 × 15 mm · 10A 250VAC',
    functionDesc: '[CLASS-REF] Mechanically switches AC mains to the 20-bar vibration pump and provides full air-gap isolation when idle.',
    safetyNote: 'UL/TÜV 10A inductive contact rating.',
    explodeOffset: [0.1, 1.8, -0.2],
  },
  {
    id: 'q2-drv',
    name: 'Q2 / D2 / R5 · Relay Driver & Flyback',
    code: 'DRV-01',
    material: 'S8050 NPN + 1N4148 Diode + 1 kΩ Resistor',
    dimensions: 'SOT-23 / SOD-123 / 0603',
    functionDesc: '[CLASS-REF] R5 (1 kΩ) drives Q2 base from MCU; D2 clamps inductive coil back-EMF spike when K1 switches off.',
    safetyNote: 'Protects Q2 and 5V rail from >60V inductive kickback.',
    explodeOffset: [0.4, 2.05, -0.2],
  },
  {
    id: 'ntc-net',
    name: 'R6 / C8 / J3 · NTC Divider & Filter',
    code: 'SNS-01',
    material: 'R6: 10 kΩ ±1% · C8: 100 nF · JST-XH 2P',
    dimensions: 'Precision Thermal ADC Conditioning',
    functionDesc: '[CLASS-REF] Forms voltage divider with thermoblock 100 kΩ NTC; C8 filters AC mains hum before MCU ADC input.',
    safetyNote: '±1% metal-film tolerance preserves ±0.5 °C brew accuracy.',
    explodeOffset: [0.15, 1.3, 0.5],
  },
  {
    id: 'j4-ui',
    name: 'J4 / R7 / R8 · UI & Flowmeter Bus (4.7 kΩ)',
    code: 'CON-02',
    material: 'JST-PH 6-Pin + 2× 4.7 kΩ Pull-Ups',
    dimensions: '3.3V / 5V Logic I/O Harness Header',
    functionDesc: '[CLASS-REF] Routes capacitive touch panel lines and Hall-effect flowmeter pulse signal (pulled up via R7/R8 4.7 kΩ) to MCU.',
    safetyNote: 'Keyed connector prevents reverse-polarity installation.',
    explodeOffset: [0.7, 1.3, 0.5],
  },
];

function buildMainPcbAssembly() {
  const { root, parts, tetherGroup, addHitProxy, registerPart } =
    createAssemblyHelpers(MAIN_PCB_PARTS);

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.3,
    metalness: 0.85,
  });
  const tinnedMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.25,
    metalness: 0.9,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.45,
    metalness: 0.15,
  });

  // PCB FR-4 Substrate (115mm x 75mm -> 5.75 x 3.75 units, 1u = 20mm)
  {
    const g = new THREE.Group();
    const fr4Mat = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      roughness: 0.42,
      metalness: 0.08,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.75, 0.14, 3.75), fr4Mat);
    g.add(board);

    // Milled HV/LV Isolation creepage slot
    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.15, 2.45),
      new THREE.MeshBasicMaterial({ color: 0x020617 })
    );
    slot.position.set(0.22, 0, 0.15);
    g.add(slot);

    // Copper traces & silkscreen outlines on top surface
    const traces = [
      [-1.8, 0.075, -0.8, 2.2, 0.06],
      [-1.2, 0.075, 0.5, 1.8, 0.06],
      [1.3, 0.075, 0.4, 2.1, 0.04],
      [1.7, 0.075, -0.5, 1.6, 0.04],
    ];
    for (const [tx, ty, tz, tw, td] of traces) {
      const tr = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.01, td), copperMat);
      tr.position.set(tx, ty, tz);
      g.add(tr);
    }

    registerPart('pcb-fr4', g, new THREE.Vector3(0, 0, 0));
  }

  // AC Terminal Block
  {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.48), blackMat);
    base.position.y = 0.11;
    g.add(base);
    for (const x of [-0.26, 0, 0.26]) {
      const tab = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.26), tinnedMat);
      tab.position.set(x, 0.36, 0);
      g.add(tab);
    }
    registerPart('ac-term', g, new THREE.Vector3(-2.3, 0.07, -1.25));
  }

  // F1 Fuse
  {
    const g = new THREE.Group();
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.72, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
    );
    tube.rotation.z = Math.PI / 2;
    tube.position.y = 0.24;
    g.add(tube);
    for (const xs of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.18, 18), tinnedMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(xs * 0.32, 0.24, 0);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.34), tinnedMat);
      clip.position.set(xs * 0.32, 0.14, 0);
      g.add(cap, clip);
    }
    registerPart('f1-fuse', g, new THREE.Vector3(-2.25, 0.07, -0.35));
  }

  // RV1 MOV
  {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.16, 22),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 })
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.42;
    g.add(disc);
    for (const xs of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8), tinnedMat);
      leg.position.set(xs * 0.16, 0.12, 0);
      g.add(leg);
    }
    registerPart('rv1-mov', g, new THREE.Vector3(-2.2, 0.07, 0.45));
  }

  // CX1 X2 Cap
  {
    const g = createBoxFilmCap(0.78, 0.52, 0.36, 0xeab308);
    registerPart('cx1-x2', g, new THREE.Vector3(-2.15, 0.07, 1.18));
  }

  // R1 Bleeder Resistor (470k)
  {
    const g = createAxialResistor(['yellow', 'violet', 'yellow', 'gold'], 0.95);
    addHitProxy(g, new THREE.BoxGeometry(0.95, 0.36, 0.36), 0, 0.16, 0);
    registerPart('r1-bleed', g, new THREE.Vector3(-1.35, 0.07, 1.48));
  }

  // D1 Bridge Rectifier
  {
    const g = createDipIc(2, 0.52, 0.44);
    registerPart('d1-bridge', g, new THREE.Vector3(-1.15, 0.07, -1.25));
  }

  // C1 10uF 400V Cap
  {
    const g = createElectrolyticCap(0.28, 0.72, 0x0f172a);
    registerPart('c1-bulk', g, new THREE.Vector3(-0.35, 0.07, -1.25));
  }

  // U1 SMPS IC
  {
    const g = createDipIc(4, 0.62, 0.40);
    registerPart('u1-smps', g, new THREE.Vector3(0.72, 0.07, -1.28));
  }

  // L1 Buck Inductor
  {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.48, 18), blackMat);
    core.position.y = 0.26;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 18), blackMat);
    cap.position.y = 0.51;
    g.add(core, cap);
    registerPart('l1-choke', g, new THREE.Vector3(1.55, 0.07, -1.25));
  }

  // C2 470uF 16V Low-ESR Cap
  {
    const g = createElectrolyticCap(0.24, 0.58, 0x1d4ed8);
    registerPart('c2-5v', g, new THREE.Vector3(2.25, 0.07, -1.10));
  }

  // U2 AMS1117-3.3 LDO
  {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.24), blackMat);
    body.position.y = 0.08;
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.12), tinnedMat);
    tab.position.set(0, 0.04, -0.15);
    g.add(body, tab);
    addHitProxy(g, new THREE.BoxGeometry(0.55, 0.30, 0.45), 0, 0.12, 0);
    registerPart('u2-ldo', g, new THREE.Vector3(2.35, 0.07, -0.25));
  }

  // C3-C6 100nF MLCC Bank
  {
    const g = new THREE.Group();
    const positions = [
      [-0.22, 0, -0.18],
      [0.22, 0, -0.18],
      [-0.22, 0, 0.18],
      [0.22, 0, 0.18],
    ];
    for (const [mx, my, mz] of positions) {
      const chip = createSmdChip('mlcc', 0.28, 0.16, 0.11);
      chip.position.set(mx, my, mz);
      g.add(chip);
    }
    addHitProxy(g, new THREE.BoxGeometry(0.85, 0.28, 0.65), 0, 0.1, 0);
    registerPart('c3-mlcc', g, new THREE.Vector3(2.15, 0.07, 0.55));
  }

  // U3 LQFP-32 MCU
  {
    const g = createLqfpMcu(0.76, 8);
    registerPart('u3-mcu', g, new THREE.Vector3(1.22, 0.07, 0.45));
  }

  // Y1 8.000 MHz Quartz Crystal
  {
    const g = new THREE.Group();
    const can = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.22), tinnedMat);
    can.position.y = 0.10;
    g.add(can);
    addHitProxy(g, new THREE.BoxGeometry(0.58, 0.28, 0.34), 0, 0.12, 0);
    registerPart('y1-xtal', g, new THREE.Vector3(1.25, 0.07, 1.32));
  }

  // U4 MOC3063M Optocoupler (spanning HV/LV isolation slot)
  {
    const g = createDipIc(3, 0.52, 0.44);
    registerPart('u4-opto', g, new THREE.Vector3(0.22, 0.07, 0.15));
  }

  // R2 / R3 Gate & Opto Resistors
  {
    const g = new THREE.Group();
    const r2 = createAxialResistor(['orange', 'orange', 'brown', 'gold'], 0.85);
    r2.position.z = -0.18;
    const r3 = createAxialResistor(['orange', 'white', 'brown', 'gold'], 0.85);
    r3.position.z = 0.18;
    g.add(r2, r3);
    addHitProxy(g, new THREE.BoxGeometry(0.95, 0.36, 0.65), 0, 0.14, 0);
    registerPart('r2-gate', g, new THREE.Vector3(-0.62, 0.07, 0.72));
  }

  // Q1 BTA16-600B Triac + Heatsink
  {
    const g = createTo220Triac();
    registerPart('q1-triac', g, new THREE.Vector3(-0.85, 0.07, -0.35));
  }

  // RC Snubber (R4 47R 1W + C7 100nF 400V)
  {
    const g = new THREE.Group();
    const r4 = createAxialResistor(['yellow', 'violet', 'black', 'gold'], 1.05);
    r4.position.z = -0.22;
    const c7 = createBoxFilmCap(0.55, 0.40, 0.25, 0xdc2626);
    c7.position.z = 0.22;
    g.add(r4, c7);
    addHitProxy(g, new THREE.BoxGeometry(0.95, 0.48, 0.72), 0, 0.2, 0);
    registerPart('snubber', g, new THREE.Vector3(-1.35, 0.07, 0.45));
  }

  // K1 Pump Relay
  {
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.75, 0.76),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32 })
    );
    box.position.y = 0.38;
    g.add(box);
    registerPart('k1-relay', g, new THREE.Vector3(0.42, 0.07, -0.58));
  }

  // Q2 / D2 / R5 Relay Driver & Flyback
  {
    const g = new THREE.Group();
    const q2 = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 0.14), blackMat);
    q2.position.set(-0.22, 0.05, 0);
    const d2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.10, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626 })
    );
    d2.position.set(0.08, 0.05, 0);
    const r5 = createSmdChip('resistor', 0.24, 0.14, 0.10);
    r5.position.set(0.36, 0, 0);
    g.add(q2, d2, r5);
    addHitProxy(g, new THREE.BoxGeometry(0.85, 0.28, 0.35), 0.06, 0.1, 0);
    registerPart('q2-drv', g, new THREE.Vector3(1.18, 0.07, -0.35));
  }

  // R6 / C8 / J3 NTC Divider Network
  {
    const g = new THREE.Group();
    const hdr = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.32, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    hdr.position.set(0, 0.16, 0.16);
    const r6 = createSmdChip('resistor', 0.24, 0.13, 0.10);
    r6.position.set(-0.18, 0, -0.18);
    const c8 = createSmdChip('mlcc', 0.24, 0.13, 0.10);
    c8.position.set(0.18, 0, -0.18);
    g.add(hdr, r6, c8);
    addHitProxy(g, new THREE.BoxGeometry(0.68, 0.36, 0.65), 0, 0.16, 0);
    registerPart('ntc-net', g, new THREE.Vector3(0.45, 0.07, 1.38));
  }

  // J4 / R7 / R8 UI & Flowmeter Bus
  {
    const g = new THREE.Group();
    const hdr = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.32, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    hdr.position.set(0, 0.16, 0.14);
    const r7 = createSmdChip('resistor', 0.24, 0.13, 0.10);
    r7.position.set(-0.18, 0, -0.18);
    const r8 = createSmdChip('resistor', 0.24, 0.13, 0.10);
    r8.position.set(0.18, 0, -0.18);
    g.add(hdr, r7, r8);
    addHitProxy(g, new THREE.BoxGeometry(0.85, 0.36, 0.65), 0, 0.16, 0);
    registerPart('j4-ui', g, new THREE.Vector3(2.15, 0.07, 1.38));
  }

  return { root, parts, tetherGroup };
}

/* ============================================================================
 * 2. CAPACITIVE TOUCH UI DAUGHTERBOARD SUB-ASSEMBLY
 * ============================================================================ */
export const TOUCH_PCB_PARTS = [
  {
    id: 'ui-glass',
    name: 'Tempered Glass Fascia',
    code: 'UI-01',
    material: 'Smoked 2.0 mm Tempered Glass',
    dimensions: '185 mm × 58 mm × 2.0 mm',
    functionDesc: 'Front dielectric touch surface printed with backlit coffee/steam icons.',
    safetyNote: 'Dielectric thickness calibrated for capacitive field coupling.',
    explodeOffset: [-2.0, 2.1, 2.3],
  },
  {
    id: 'ui-oca',
    name: 'Optical Bonding Gasket & Diffuser',
    code: 'UI-02',
    material: 'Silicone Light-Pipe + Acrylic Adhesive',
    dimensions: '180 mm × 54 mm × 1.5 mm',
    functionDesc: 'Eliminates air gaps between copper touch sensors and glass while diffusing SMD LED light.',
    safetyNote: 'Prevents moisture condensation false triggers.',
    explodeOffset: [-1.2, 0.2, 1.2],
  },
  {
    id: 'ui-pcb',
    name: 'UI Daughterboard FR-4',
    code: 'UI-03',
    material: 'FR-4 Matte Black Soldermask',
    dimensions: '176 mm × 50 mm × 1.2 mm',
    functionDesc: '[CLASS-REF] Carries 5 etched copper capacitive sensor pads, ESD series resistors, and LED indicators.',
    safetyNote: 'Hatched ground plane behind pads minimizes parasitic capacitance.',
    explodeOffset: [1.0, 0.1, -1.8],
  },
  {
    id: 'ui-pads',
    name: '5× Copper Capacitive Electrode Pads',
    code: 'UI-04',
    material: 'Etched ENIG Gold/Copper Pads',
    dimensions: '5× Ø 14 mm Sensor Electrodes',
    functionDesc: '[CLASS-REF] Measures finger-induced capacitance change (~1–3 pF delta) through the front glass.',
    safetyNote: 'Surrounded by driven guard rings.',
    explodeOffset: [1.3, 1.1, 0.1],
  },
  {
    id: 'ui-ic',
    name: 'U1 · Capacitive Touch Controller IC',
    code: 'UI-05',
    material: 'SOP-16 / TTP226-Class IC',
    dimensions: '10 × 4 mm · 8-Ch Touch Sensor',
    functionDesc: '[CLASS-REF] Auto-calibrating charge-transfer ASIC debouncing finger touches and outputting logic signals to main MCU.',
    safetyNote: 'Auto-recalibrates every 4 s for humidity drift.',
    explodeOffset: [-1.8, -1.3, 0.5],
  },
  {
    id: 'ui-res',
    name: 'R_S1–R_S5 · 560 Ω ESD Series Resistors',
    code: 'UI-06',
    material: '5× 0603 Thick-Film Resistors (560 Ω)',
    dimensions: '560 Ω ±5% · 0603 Package',
    functionDesc: '[CLASS-REF] Placed in series between each copper pad and touch IC pin to limit static discharge (ESD) spikes.',
    safetyNote: 'Protects IC pins against ±8 kV contact discharge.',
    explodeOffset: [-0.4, -1.6, 0.9],
  },
  {
    id: 'ui-caps',
    name: 'C_S1–C_S5 + C_VDD · Tuning & Bypass Caps',
    code: 'UI-07',
    material: '5× 22 pF C0G + 100 nF X7R MLCC',
    dimensions: '0603 Ceramic Tuning Bank',
    functionDesc: '[CLASS-REF] 22 pF C0G capacitors tune per-pad touch sensitivity; 100 nF decouples 3.3V supply noise.',
    safetyNote: 'C0G dielectric guarantees zero thermal capacitance drift.',
    explodeOffset: [1.1, -1.6, 0.9],
  },
  {
    id: 'ui-leds',
    name: 'D1–D5 / R_L · 0603 Indicator LEDs + 330 Ω',
    code: 'UI-08',
    material: '5× SMD LEDs + 5× 330 Ω Limiters',
    dimensions: 'Amber (Power) + Cyan (Brew/Steam)',
    functionDesc: '[CLASS-REF] Illuminated mode indicators current-limited at ~5 mA via 330 Ω series resistors.',
    safetyNote: 'PWM-dimmed during standby mode.',
    explodeOffset: [1.3, 2.6, -0.2],
  },
  {
    id: 'ui-hdr',
    name: 'J1 · 6-Pin Ribbon Connector',
    code: 'UI-09',
    material: '2.0 mm Pitch JST-PH Header',
    dimensions: 'VCC / GND / 4× Signal Lines',
    functionDesc: '[CLASS-REF] Connects UI daughterboard back to J4 on the Main Power Control PCB.',
    safetyNote: 'Silicone strain-relief boot prevents vibration fatigue.',
    explodeOffset: [1.1, -1.2, -0.2],
  },
];

function buildTouchPcbAssembly() {
  const { root, parts, tetherGroup, addHitProxy, registerPart } =
    createAssemblyHelpers(TOUCH_PCB_PARTS);

  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.88 });

  // 1. Glass fascia
  {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 1.75, 0.12),
      new THREE.MeshPhysicalMaterial({
        color: 0x090d16,
        roughness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.72,
      })
    );
    g.add(glass);
    registerPart('ui-glass', g, new THREE.Vector3(0, 0, 0.48));
  }

  // 2. OCA Gasket
  {
    const g = new THREE.Group();
    const gasket = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 1.62, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x334155, transparent: true, opacity: 0.55 })
    );
    g.add(gasket);
    registerPart('ui-oca', g, new THREE.Vector3(0, 0, 0.30));
  }

  // 3. UI PCB
  {
    const g = new THREE.Group();
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(5.3, 1.52, 0.10), blackMat);
    g.add(pcb);
    registerPart('ui-pcb', g, new THREE.Vector3(0, 0, 0));
  }

  // 4. 5 Copper Pads
  {
    const g = new THREE.Group();
    for (const x of [-1.8, -0.9, 0, 0.9, 1.8]) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 24), goldMat);
      pad.rotation.x = Math.PI / 2;
      pad.position.set(x, 0.12, 0.07);
      g.add(pad);
    }
    addHitProxy(g, new THREE.BoxGeometry(4.4, 0.75, 0.25), 0, 0.12, 0.07);
    registerPart('ui-pads', g, new THREE.Vector3(0, 0, 0.06));
  }

  // 5. Touch IC
  {
    const g = createDipIc(4, 0.65, 0.35);
    g.rotation.x = -Math.PI / 2;
    registerPart('ui-ic', g, new THREE.Vector3(-1.45, -0.35, -0.10));
  }

  // 6. 5x 560R ESD Resistors
  {
    const g = new THREE.Group();
    for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) {
      const r = createSmdChip('resistor', 0.22, 0.12, 0.09);
      r.rotation.x = -Math.PI / 2;
      r.position.set(x, 0, 0);
      g.add(r);
    }
    addHitProxy(g, new THREE.BoxGeometry(1.8, 0.35, 0.3), 0, 0, 0);
    registerPart('ui-res', g, new THREE.Vector3(0, -0.40, -0.09));
  }

  // 7. 5x 22pF Tuning + Bypass Caps
  {
    const g = new THREE.Group();
    for (const x of [-0.7, -0.35, 0, 0.35, 0.7, 1.05]) {
      const c = createSmdChip('mlcc', 0.22, 0.12, 0.09);
      c.rotation.x = -Math.PI / 2;
      c.position.set(x, 0, 0);
      g.add(c);
    }
    addHitProxy(g, new THREE.BoxGeometry(2.1, 0.35, 0.3), 0.15, 0, 0);
    registerPart('ui-caps', g, new THREE.Vector3(0.45, -0.15, -0.09));
  }

  // 8. 5x Indicator LEDs + 330R Limiters
  {
    const g = new THREE.Group();
    [-1.8, -0.9, 0, 0.9, 1.8].forEach((x, idx) => {
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.12, 0.08),
        new THREE.MeshBasicMaterial({ color: idx === 0 ? 0xf59e0b : 0x38bdf8 })
      );
      led.position.set(x, 0.50, 0.08);
      g.add(led);
    });
    addHitProxy(g, new THREE.BoxGeometry(4.2, 0.4, 0.25), 0, 0.5, 0.08);
    registerPart('ui-leds', g, new THREE.Vector3(0, 0, 0.05));
  }

  // 9. 6-Pin Header
  {
    const g = new THREE.Group();
    const hdr = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.34, 0.30),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc })
    );
    g.add(hdr);
    registerPart('ui-hdr', g, new THREE.Vector3(2.05, -0.35, -0.22));
  }

  return { root, parts, tetherGroup };
}

/* ============================================================================
 * 3. 1500W THERMOBLOCK THERMAL SUB-ASSEMBLY
 * ============================================================================ */
export const THERMOBLOCK_PARTS = [
  {
    id: 'tb-upper',
    name: 'Die-Cast Aluminum Top Half',
    code: 'THM-01',
    material: 'ADC12 Die-Cast Aluminum',
    dimensions: '72 mm × 58 mm × 31 mm',
    functionDesc: 'High thermal-conductivity housing clamping the heating element against the stainless water passage.',
    safetyNote: 'Thermal mass stabilizes brew temperature fluctuations.',
    explodeOffset: [0, 2.0, 0],
  },
  {
    id: 'tb-lower',
    name: 'Die-Cast Aluminum Base Half',
    code: 'THM-02',
    material: 'ADC12 Die-Cast Aluminum',
    dimensions: '72 mm × 58 mm × 31 mm',
    functionDesc: 'Lower thermal mass plate bolted to upper half with M5 hex fasteners.',
    safetyNote: 'Mounted to chassis via ceramic thermal standoffs.',
    explodeOffset: [0, -2.0, 0],
  },
  {
    id: 'tb-calrod',
    name: '1500W Calrod Heating Element (35.3 Ω)',
    code: 'THM-03',
    material: 'Nichrome Coil + MgO + Incoloy Sheath',
    dimensions: '1500 W @ 230 VAC (~35.3 Ω Cold)',
    functionDesc: 'Tubular resistance heater cast inside the aluminum block; driven by BTA16 triac Q1.',
    safetyNote: 'Continuity test: ~35 Ω across spade terminals.',
    explodeOffset: [-2.6, 0.4, 0.8],
  },
  {
    id: 'tb-tube',
    name: '304 Stainless U-Waterway Coil',
    code: 'THM-04',
    material: 'Food-Grade 304 Stainless Steel',
    dimensions: 'Ø 6.0 mm ID · 20-Bar Burst >60 Bar',
    functionDesc: 'Pressurized internal flash-heating water channel transferring heat without aluminum water contact.',
    safetyNote: 'Flush periodically with citric acid descaler.',
    explodeOffset: [2.6, 0.3, 0.7],
  },
  {
    id: 'tb-ntc',
    name: 'NTC 100 kΩ Temperature Probe',
    code: 'THM-05',
    material: 'Glass-Encapsulated NTC + Brass Lug',
    dimensions: '100 kΩ @ 25 °C · B=3950 K',
    functionDesc: 'Feeds live block temperature to R6/C8 ADC divider on Main PCB; resistance drops to ~8.8 kΩ at 92 °C brew.',
    safetyNote: 'Torque M4 screw with thermal grease.',
    explodeOffset: [-0.8, 1.6, 1.8],
  },
  {
    id: 'tb-fuses',
    name: '2× Klixon Thermal Cutoffs (165°C / 192°C)',
    code: 'THM-06',
    material: 'Bi-Metal Disc + Ceramic Body (10A)',
    dimensions: 'Dual Series Thermal Safety Fuses',
    functionDesc: 'Hardware fail-safe switches wired directly in series with AC heater line if triac Q1 shorts closed.',
    safetyNote: '192°C one-shot thermal fuse blows permanently on dry-boil.',
    explodeOffset: [1.8, 1.5, 1.9],
  },
  {
    id: 'tb-fittings',
    name: 'Brass Compression Nuts & Viton O-Rings',
    code: 'THM-07',
    material: 'Machined Brass + FKM Viton (220 °C)',
    dimensions: '1/8" BSP Brass + 4× Viton Seals',
    functionDesc: 'High-pressure leak-free couplings joining PTFE braided tubing to thermoblock inlet/outlet.',
    safetyNote: 'FKM Viton seals tolerate 135 °C+ steam cycles.',
    explodeOffset: [0, -0.5, 2.5],
  },
];

function buildThermoblockAssembly() {
  const { root, parts, tetherGroup, addHitProxy, registerPart } =
    createAssemblyHelpers(THERMOBLOCK_PARTS);

  const aluMat = () =>
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.88 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.3, metalness: 0.85 });

  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.78, 2.8), aluMat()));
    registerPart('tb-upper', g, new THREE.Vector3(0, 0.42, 0));
  }
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.78, 2.8), aluMat()));
    registerPart('tb-lower', g, new THREE.Vector3(0, -0.42, 0));
  }
  {
    const g = new THREE.Group();
    const coil = createHelicalCoil(0.85, 0.55, 2, 0.14, copperMat);
    coil.rotation.x = Math.PI / 2;
    const term1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 12), brassMat);
    term1.position.set(-0.9, 0.35, -1.2);
    const term2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 12), brassMat);
    term2.position.set(0.9, 0.35, -1.2);
    g.add(coil, term1, term2);
    addHitProxy(g, new THREE.BoxGeometry(2.4, 0.9, 2.4), 0, 0, -0.2);
    registerPart('tb-calrod', g, new THREE.Vector3(0, 0, 0));
  }
  {
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.7, 0, 1.3),
      new THREE.Vector3(-0.7, 0, -0.8),
      new THREE.Vector3(0, 0, -1.1),
      new THREE.Vector3(0.7, 0, -0.8),
      new THREE.Vector3(0.7, 0, 1.3),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.13, 12, false), steelMat));
    addHitProxy(g, new THREE.BoxGeometry(1.8, 0.45, 2.6), 0, 0, 0.1);
    registerPart('tb-tube', g, new THREE.Vector3(0, 0.05, 0));
  }
  {
    const g = new THREE.Group();
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.35, 14), brassMat);
    const probe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.4, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    probe.position.y = 0.3;
    g.add(lug, probe);
    addHitProxy(g, new THREE.CylinderGeometry(0.32, 0.32, 0.85, 12), 0, 0.15, 0);
    registerPart('tb-ntc', g, new THREE.Vector3(-0.95, 0.90, 0.75));
  }
  {
    const g = new THREE.Group();
    for (const x of [-0.45, 0.45]) {
      const k = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.28, 16),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc })
      );
      k.position.x = x;
      g.add(k);
    }
    addHitProxy(g, new THREE.BoxGeometry(1.4, 0.45, 0.6), 0, 0, 0);
    registerPart('tb-fuses', g, new THREE.Vector3(0.75, 0.90, 0.75));
  }
  {
    const g = new THREE.Group();
    const oRingMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 });
    for (const x of [-0.7, 0.7]) {
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.30, 6), brassMat);
      nut.rotation.x = Math.PI / 2;
      nut.position.set(x, 0, 0);
      const oring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 18), oRingMat);
      oring.position.set(x, 0, 0.22);
      g.add(nut, oring);
    }
    addHitProxy(g, new THREE.BoxGeometry(1.9, 0.65, 0.65), 0, 0, 0.1);
    registerPart('tb-fittings', g, new THREE.Vector3(0, 0.05, 1.50));
  }

  return { root, parts, tetherGroup };
}

/* ============================================================================
 * 4. 20-BAR VIBRATION PUMP & HYDRAULICS SUB-ASSEMBLY
 * ============================================================================ */
export const PUMP_PARTS = [
  {
    id: 'pmp-coil',
    name: '210 Ω Electromagnetic Solenoid Bobbin',
    code: 'PMP-01',
    material: 'Enameled Copper Winding + Glass Nylon',
    dimensions: '48 W · 230 VAC 50 Hz (~210 Ω)',
    functionDesc: 'Generates 50 Hz alternating magnetic pulses pulling the internal steel piston back against the spring.',
    safetyNote: 'Embedded thermal fuse protects coil against dry running.',
    explodeOffset: [0, 1.9, 0],
  },
  {
    id: 'pmp-diode',
    name: 'D_P · 1N4007 Half-Wave Rectifier Diode',
    code: 'PMP-02',
    material: 'Silicon Rectifier Diode (DO-41)',
    dimensions: '1000 V · 1 A Series Diode',
    functionDesc: '[CLASS-REF] Clips negative AC half-cycles so the pump oscillates cleanly at 25/50 Hz unidirectional strokes.',
    safetyNote: 'Standard ULKA EX5/EP5 internal coil rectifier.',
    explodeOffset: [-2.4, 1.7, 1.1],
  },
  {
    id: 'pmp-yoke',
    name: 'Laminated E-I Silicon Steel Frame',
    code: 'PMP-03',
    material: '0.5 mm Laminated Grain-Oriented Steel',
    dimensions: '54 × 54 × 62 mm Magnetic Core',
    functionDesc: 'Concentrates magnetic flux around the central stainless barrel while minimizing eddy-current heating.',
    safetyNote: 'Clamps coil assembly rigidly.',
    explodeOffset: [2.5, 1.2, -0.5],
  },
  {
    id: 'pmp-piston',
    name: 'Hollow Armature Piston & Return Spring',
    code: 'PMP-04',
    material: '430 Magnetic Stainless + Music Wire',
    dimensions: 'Ø 9 mm × 42 mm Stroke Piston',
    functionDesc: 'Oscillating core that sucks water on the magnetic retract stroke and drives high-pressure pulses on spring return.',
    safetyNote: 'Precision lapped clearance; requires clean water.',
    explodeOffset: [-2.4, -0.1, 1.6],
  },
  {
    id: 'pmp-check',
    name: 'Brass Check Ball, Spring & Viton Seat',
    code: 'PMP-05',
    material: 'Brass Seat / SS Ball / Viton O-Ring',
    dimensions: 'Ø 4.0 mm Check Ball + Spring',
    functionDesc: 'One-way check valve preventing 20-bar brew pressure from flowing backward toward the water tank.',
    safetyNote: 'Scale buildup here causes loss of brew pressure.',
    explodeOffset: [0, -1.9, 1.8],
  },
  {
    id: 'pmp-opv',
    name: 'Over-Pressure Relief Valve (OPV)',
    code: 'PMP-06',
    material: 'Brass Body + Calibrated SS Spring',
    dimensions: '12–20 Bar Relief Bypass',
    functionDesc: 'Bypasses excess water back toward tank/drip line if portafilter puck blocks flow above max rating.',
    safetyNote: 'Protects PTFE hoses from over-pressurization.',
    explodeOffset: [2.4, -1.2, 1.3],
  },
  {
    id: 'pmp-mounts',
    name: 'EPDM Vibration Isolation Boots',
    code: 'PMP-07',
    material: '60-Shore EPDM Elastomer',
    dimensions: 'Dual Acoustic Damper Saddles',
    functionDesc: 'Decouples 50 Hz vibration from the stainless chassis to keep operating noise under ~62 dB.',
    safetyNote: 'Replace if rubber hardens over years of heat.',
    explodeOffset: [0, -2.2, -1.4],
  },
  {
    id: 'pmp-flow',
    name: 'Hall-Effect Turbine Flowmeter',
    code: 'PMP-08',
    material: 'POM Rotor + Magnet + Hall IC',
    dimensions: '5VDC Pulse Output (Pull-up R7/R8)',
    functionDesc: 'Counts volumetric water pulses on the cold inlet before the pump so MCU cuts off 1-Cup / 2-Cup shots accurately.',
    safetyNote: '3-wire JST harness (VCC, GND, PULSE) to Main PCB J4.',
    explodeOffset: [-2.4, -1.6, -1.4],
  },
];

function buildPumpAssembly() {
  const { root, parts, tetherGroup, addHitProxy, registerPart } =
    createAssemblyHelpers(PUMP_PARTS);

  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.3, metalness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.88 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.88 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75 });

  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.8, 24), copperMat));
    registerPart('pmp-coil', g, new THREE.Vector3(0, 0, 0));
  }
  {
    const g = new THREE.Group();
    const diode = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.45, 14), rubberMat);
    diode.rotation.z = Math.PI / 2;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.08, 14), steelMat);
    band.rotation.z = Math.PI / 2;
    band.position.x = 0.14;
    g.add(diode, band);
    addHitProxy(g, new THREE.BoxGeometry(0.7, 0.4, 0.4), 0, 0, 0);
    registerPart('pmp-diode', g, new THREE.Vector3(-0.75, 0.95, 0.55));
  }
  {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 1.95, 2.15),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.8, transparent: true, opacity: 0.68 })
    );
    g.add(frame);
    registerPart('pmp-yoke', g, new THREE.Vector3(0, 0, 0));
  }
  {
    const g = new THREE.Group();
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.65, 18), steelMat);
    const spr = createHelicalCoil(0.29, 0.95, 6, 0.04, steelMat);
    spr.position.y = -0.35;
    g.add(piston, spr);
    addHitProxy(g, new THREE.CylinderGeometry(0.38, 0.38, 1.8, 12), 0, 0, 0);
    registerPart('pmp-piston', g, new THREE.Vector3(0, 0.15, 0));
  }
  {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.42, 18), brassMat);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), steelMat);
    ball.position.y = 0.32;
    g.add(seat, ball);
    addHitProxy(g, new THREE.CylinderGeometry(0.38, 0.38, 0.85, 12), 0, 0.15, 0);
    registerPart('pmp-check', g, new THREE.Vector3(0, 1.15, 0));
  }
  {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.85, 16), brassMat);
    const barb = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.45, 12), brassMat);
    barb.rotation.z = Math.PI / 2;
    barb.position.x = 0.35;
    g.add(body, barb);
    registerPart('pmp-opv', g, new THREE.Vector3(0.45, 1.45, 0));
  }
  {
    const g = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 2.3), rubberMat);
    b1.position.y = -1.2;
    g.add(b1);
    registerPart('pmp-mounts', g, new THREE.Vector3(0, 0, 0));
  }
  {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.35, 20),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
    );
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.10, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x064e3b })
    );
    pcb.position.y = 0.22;
    g.add(body, pcb);
    registerPart('pmp-flow', g, new THREE.Vector3(0, -1.75, 0));
  }

  return { root, parts, tetherGroup };
}

export const VANTRO_SUBSYSTEMS = {
  'vantro-main-pcb': {
    id: 'vantro-main-pcb',
    parentDeviceId: 'vantro-x1',
    parentPartId: 'mainPcb',
    shortLabel: 'Main Control PCB',
    title: 'MAIN POWER & CONTROL PCB',
    badge: '23 COMPONENTS',
    telemetry: [
      { label: 'SUBSTRATE', value: '115 × 75 mm FR-4' },
      { label: 'HV STAGE', value: '230V · BTA16 + Relay' },
      { label: 'LV LOGIC', value: '5V SMPS → 3.3V LDO' },
      { label: 'BASIS', value: 'Class-Ref Schematic' },
    ],
    defaultSummary: {
      title: 'Main Power & Control PCB (23 Components)',
      material: 'FR-4 / Copper / SMD + Through-Hole BOM',
      dimensions: '115 × 75 × 1.6 mm',
      desc: 'Reference 230VAC espresso controller down to individual resistors (R1–R8), capacitors (CX1, C1–C8), BTA16 triac, MOC3063 opto, relay, and MCU.',
      safety: 'Class-reference topology (Vantro proprietary PCB files unpublished).',
    },
    cameraPos: [0.2, 6.2, 12.2],
    rootRotation: [0.16, -0.32, 0],
    parts: MAIN_PCB_PARTS,
    buildAssembly: buildMainPcbAssembly,
  },
  'vantro-touch-pcb': {
    id: 'vantro-touch-pcb',
    parentDeviceId: 'vantro-x1',
    parentPartId: 'touchPanel',
    shortLabel: 'Touch UI PCB',
    title: 'CAPACITIVE TOUCH UI PCB',
    badge: '9 COMPONENTS',
    telemetry: [
      { label: 'PANEL', value: '185 × 58 mm Glass' },
      { label: 'SENSE', value: '5× Copper Pads' },
      { label: 'ESD/TUNE', value: '560 Ω + 22 pF Banks' },
      { label: 'BASIS', value: 'Class-Ref UI Board' },
    ],
    defaultSummary: {
      title: 'Capacitive Touch UI Daughterboard (9 Components)',
      material: 'Tempered Glass / OCA / Black FR-4',
      dimensions: '185 × 58 × 4.7 mm',
      desc: 'Capacitive touch interface exploded into tempered glass fascia, OCA diffuser, 5 copper pads, touch ASIC, 560 Ω ESD resistors, and 22 pF tuning MLCCs.',
      safety: 'Class-reference capacitive touch topology.',
    },
    cameraPos: [0.2, 2.0, 12.6],
    rootRotation: [0.18, -0.58, 0],
    parts: TOUCH_PCB_PARTS,
    buildAssembly: buildTouchPcbAssembly,
  },
  'vantro-thermoblock': {
    id: 'vantro-thermoblock',
    parentDeviceId: 'vantro-x1',
    parentPartId: 'thermoblock',
    shortLabel: '1500W Thermoblock',
    title: '1500W THERMOBLOCK HEATER',
    badge: '7 COMPONENTS',
    telemetry: [
      { label: 'POWER', value: '1500 W (~35.3 Ω)' },
      { label: 'SENSOR', value: '100 kΩ NTC Probe' },
      { label: 'CUTOFF', value: '165 °C / 192 °C Klixon' },
      { label: 'SEALS', value: 'FKM Viton + Brass' },
    ],
    defaultSummary: {
      title: '1500W Thermoblock Thermal Sub-Assembly (7 Components)',
      material: 'ADC12 Aluminum / Incoloy / 304 SS / Brass',
      dimensions: '72 × 58 × 62 mm',
      desc: 'Exploded thermal heater assembly exposing die-cast halves, 35.3 Ω calrod coil, 304 SS U-waterway, 100 kΩ NTC probe, and dual safety thermal fuses.',
      safety: '1500W spec verified; sensor/fuse ratings class-reference.',
    },
    cameraPos: [0.2, 1.8, 11.2],
    rootRotation: [0.18, -0.42, 0],
    parts: THERMOBLOCK_PARTS,
    buildAssembly: buildThermoblockAssembly,
  },
  'vantro-pump': {
    id: 'vantro-pump',
    parentDeviceId: 'vantro-x1',
    parentPartId: 'pump',
    shortLabel: '20-Bar Pump & Valve',
    title: '20-BAR PUMP & FLOWMETER',
    badge: '8 COMPONENTS',
    telemetry: [
      { label: 'PRESSURE', value: '20-Bar Peak / OPV' },
      { label: 'COIL', value: '210 Ω + 1N4007 Diode' },
      { label: 'PISTON', value: 'SS Armature + Check' },
      { label: 'METER', value: 'Hall-Effect Turbine' },
    ],
    defaultSummary: {
      title: '20-Bar Vibration Pump & Hydraulic Sub-Assembly (8 Components)',
      material: 'Copper / 430 SS / Brass / EPDM',
      dimensions: '54 × 54 × 115 mm',
      desc: 'Internal breakdown of the 20-bar Italian-style pump: 210 Ω coil, 1N4007 rectifier diode, E-I yoke, hollow piston, check ball, OPV, and Hall flowmeter.',
      safety: '20-bar rating verified; internal Ulka-class topology.',
    },
    cameraPos: [0.2, 1.4, 11.2],
    rootRotation: [0.12, -0.35, 0],
    parts: PUMP_PARTS,
    buildAssembly: buildPumpAssembly,
  },
};
