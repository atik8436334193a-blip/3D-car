import * as THREE from 'three';
import {
  BodyKitStyle,
  SpoilerStyle,
  VehicleCustomization,
  VehicleSpec,
  WheelStyle,
} from './types';
import { ProceduralTexturePack } from './textures';

export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group; // pitches, rolls, bounces on suspension
  wheels: Array<{
    pivot: THREE.Group; // steering + suspension vertical travel
    spin: THREE.Group; // rolling wheel + rim
    isFront: boolean;
    baseY: number;
  }>;
  steeringWheel: THREE.Group;
  headlightMeshes: THREE.MeshStandardMaterial[];
  headlightBeams: THREE.Mesh[];
  brakeLightMat: THREE.MeshStandardMaterial;
  reverseLightMat: THREE.MeshStandardMaterial;
  leftIndMat: THREE.MeshStandardMaterial;
  rightIndMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  underglowMat: THREE.MeshBasicMaterial;
  underglowMesh: THREE.Mesh;
  paintMat: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  rimMat: THREE.MeshStandardMaterial;
  spoilerGroup: THREE.Group;
  bodyKitGroup: THREE.Group;
  wheelStyleGroups: THREE.Group[];
  cockpitOffset: THREE.Vector3;
  hoodOffset: THREE.Vector3;
  spec: VehicleSpec;
  applyCustomization: (cust: VehicleCustomization) => void;
  setLights: (headlights: boolean, braking: boolean, reversing: boolean, leftInd: boolean, rightInd: boolean, blinkOn: boolean) => void;
  setNitroVisual: (active: boolean, intensity: number) => void;
  dispose: () => void;
}

function buildRimGroup(style: WheelStyle, radius: number, width: number, mat: THREE.Material, accentMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const innerR = radius * 0.66;

  // Outer lip barrel
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR, innerR, width * 0.72, 20, 1, true),
    mat
  );
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);

  // Center hub cap
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR * 0.25, innerR * 0.28, width * 0.78, 12),
    accentMat
  );
  hub.rotation.z = Math.PI / 2;
  g.add(hub);

  const spokeCount = style === 'fiveSpoke' ? 5 : style === 'turbine' ? 8 : style === 'mesh' ? 10 : 6;
  const sideOffset = width * 0.34;

  if (style === 'aeroDisc') {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(innerR * 0.94, innerR * 0.94, 0.04, 24),
      mat
    );
    disc.rotation.z = Math.PI / 2;
    disc.position.x = sideOffset;
    g.add(disc);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.06, innerR * 0.42, 0.06), accentMat);
      slot.position.set(sideOffset, Math.cos(a) * innerR * 0.56, Math.sin(a) * innerR * 0.56);
      slot.rotation.x = a;
      g.add(slot);
    }
  } else {
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const spokeThick = style === 'fiveSpoke' ? 0.075 : style === 'turbine' ? 0.048 : 0.036;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, innerR * 0.92, spokeThick),
        mat
      );
      spoke.position.set(
        sideOffset,
        Math.cos(a) * innerR * 0.48,
        Math.sin(a) * innerR * 0.48
      );
      spoke.rotation.x = a + (style === 'turbine' ? 0.25 : 0);
      g.add(spoke);
    }
  }

  // Inner backing disc (opposite side mirror look)
  const backDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR * 0.9, innerR * 0.9, 0.04, 16),
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.7, metalness: 0.6 })
  );
  backDisc.rotation.z = Math.PI / 2;
  backDisc.position.x = -width * 0.22;
  g.add(backDisc);

  return g;
}

function buildSpoiler(style: SpoilerStyle, width: number, bodyTopY: number, rearZ: number, paintMat: THREE.Material, carbonMat: THREE.Material, accentMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  if (style === 'none') return g;

  if (style === 'lip') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.08, 0.22), carbonMat);
    lip.position.set(0, bodyTopY + 0.06, rearZ + 0.08);
    lip.rotation.x = 0.3;
    g.add(lip);
  } else if (style === 'gt') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 1.02, 0.06, 0.34), carbonMat);
    wing.position.set(0, bodyTopY + 0.38, rearZ + 0.14);
    wing.rotation.x = 0.14;
    g.add(wing);

    [-1, 1].forEach((side) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.22), paintMat);
      pylon.position.set(side * width * 0.34, bodyTopY + 0.19, rearZ + 0.12);
      g.add(pylon);

      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.42), accentMat);
      endplate.position.set(side * width * 0.51, bodyTopY + 0.37, rearZ + 0.15);
      g.add(endplate);
    });
  } else if (style === 'aero') {
    const wingMain = new THREE.Mesh(new THREE.BoxGeometry(width * 1.1, 0.055, 0.42), carbonMat);
    wingMain.position.set(0, bodyTopY + 0.5, rearZ + 0.16);
    wingMain.rotation.x = 0.18;
    g.add(wingMain);

    const flap = new THREE.Mesh(new THREE.BoxGeometry(width * 1.06, 0.04, 0.2), paintMat);
    flap.position.set(0, bodyTopY + 0.58, rearZ + 0.26);
    flap.rotation.x = 0.32;
    g.add(flap);

    [-1, 1].forEach((side) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.52, 0.28), carbonMat);
      strut.position.set(side * width * 0.3, bodyTopY + 0.26, rearZ + 0.14);
      strut.rotation.x = -0.18;
      g.add(strut);

      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.56), paintMat);
      endplate.position.set(side * width * 0.55, bodyTopY + 0.48, rearZ + 0.18);
      g.add(endplate);
    });
  }

  return g;
}

function buildBodyKit(kit: BodyKitStyle, spec: VehicleSpec, carbonMat: THREE.Material, paintMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const { length, width, clearance } = spec.dimensions;
  const halfL = length / 2;
  const halfW = width / 2;

  if (kit === 'stock') return g;

  const extraW = kit === 'widebody' ? 0.16 : kit === 'track' ? 0.09 : 0.04;
  // Front splitter
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(width + extraW * 1.2, 0.06, kit === 'street' ? 0.32 : 0.48),
    carbonMat
  );
  splitter.position.set(0, clearance + 0.04, -halfL - (kit === 'track' || kit === 'widebody' ? 0.08 : 0.02));
  g.add(splitter);

  // Side skirts
  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.14 + extraW * 0.5, 0.09, length * 0.56),
      carbonMat
    );
    skirt.position.set(side * (halfW + extraW * 0.35), clearance + 0.06, 0);
    g.add(skirt);

    if (kit === 'widebody') {
      // Widebody fender flares front & rear
      [-spec.dimensions.wheelBase / 2, spec.dimensions.wheelBase / 2].forEach((zOff) => {
        const flare = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, spec.dimensions.bodyHeight * 0.55, spec.dimensions.wheelRadius * 2.15),
          paintMat
        );
        flare.position.set(side * (halfW + 0.06), clearance + spec.dimensions.wheelRadius * 0.88, zOff);
        g.add(flare);
      });
    }
  });

  if (kit === 'track' || kit === 'widebody') {
    // Rear diffuser fins
    for (let i = -2; i <= 2; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.24), carbonMat);
      fin.position.set(i * (width * 0.16), clearance + 0.1, halfL + 0.02);
      g.add(fin);
    }
    // Front canards
    [-1, 1].forEach((side) => {
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.22), carbonMat);
      canard.position.set(side * (halfW + 0.04), clearance + 0.22, -halfL + 0.28);
      canard.rotation.z = side * 0.32;
      g.add(canard);
    });
  }

  return g;
}

export function buildVehicle(
  spec: VehicleSpec,
  customization: VehicleCustomization,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean
): VehicleRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const d = spec.dimensions;
  const halfL = d.length / 2;
  const halfW = d.width / 2;

  // Materials
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(customization.paintColor),
      metalness: customization.paintFinish === 'matte' ? 0.25 : 0.88,
      roughness: customization.paintFinish === 'matte' ? 0.62 : customization.paintFinish === 'gloss' ? 0.1 : 0.16,
      clearcoat: customization.paintFinish === 'matte' ? 0.08 : 1.0,
      clearcoatRoughness: 0.045,
      reflectivity: 1.0,
    })
  );

  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#131720',
      roughness: 0.42,
      metalness: 0.55,
      bumpMap: textures.carbonBump,
      bumpScale: 0.015,
    })
  );

  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0d1119',
      roughness: 0.72,
      metalness: 0.25,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      metalness: 0.15,
      roughness: 0.06,
      transparent: true,
      opacity: Math.max(0.32, customization.windowTint),
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    })
  );

  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(customization.wheelColor),
      metalness: 0.9,
      roughness: 0.22,
    })
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(customization.neonColor),
      metalness: 0.45,
      roughness: 0.35,
    })
  );

  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.leatherMap,
      roughnessMap: textures.leatherRoughness,
      bumpMap: textures.leatherBump,
      bumpScale: 0.025,
      roughness: 0.86,
      metalness: 0.04,
    })
  );

  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#111418',
      roughness: 0.92,
      metalness: 0.03,
      normalMap: textures.tireNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
    })
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: new THREE.Color('#e0f2fe'),
      emissiveIntensity: 3.2,
      roughness: 0.1,
      metalness: 0.2,
      toneMapped: false,
    })
  );

  const brakeLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: new THREE.Color('#ff1e2e'),
      emissiveIntensity: 1.4,
      roughness: 0.15,
      toneMapped: false,
    })
  );

  const reverseLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: new THREE.Color('#f8fafc'),
      emissiveIntensity: 0.0,
      roughness: 0.2,
    })
  );

  const leftIndMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#78350f',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.0,
      roughness: 0.2,
    })
  );

  const rightIndMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#78350f',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.0,
      roughness: 0.2,
    })
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.96,
      roughness: 0.12,
    })
  );

  // 1. Primary sculpted chassis silhouette via ExtrudeGeometry along side profile (X = width, shape XY -> ZY)
  const shape = new THREE.Shape();
  const baseY = d.clearance;
  const topY = baseY + d.bodyHeight;
  const noseLowY = baseY + d.bodyHeight * (1 - d.noseSlope * 0.55);

  shape.moveTo(-halfL, baseY + 0.06);
  shape.lineTo(halfL, baseY + 0.04);
  shape.lineTo(halfL, topY * 0.92);
  shape.lineTo(halfL - 0.18, topY);
  shape.lineTo(-halfL + d.hoodLength, topY);
  shape.lineTo(-halfL + 0.22, noseLowY + 0.14);
  shape.lineTo(-halfL, noseLowY);
  shape.closePath();

  const extrudeWidth = d.width - 0.14;
  const chassisGeo = trackGeo(
    new THREE.ExtrudeGeometry(shape, {
      depth: extrudeWidth,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.05,
      bevelSegments: isSoftwareGl ? 2 : 3,
    })
  );
  // Rotate so shape X maps to local Z (-halfL = front), depth centers along X
  chassisGeo.translate(0, 0, -extrudeWidth / 2);
  chassisGeo.rotateY(-Math.PI / 2);
  const chassisMesh = new THREE.Mesh(chassisGeo, paintMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  // 2. Underbody dark carbon pan
  const pan = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.94, 0.1, d.length * 0.96)),
    darkTrimMat
  );
  pan.position.set(0, baseY + 0.04, 0);
  bodyGroup.add(pan);

  // 3. Secondary Cabin / Greenhouse (beveled trapezoid)
  const cabShape = new THREE.Shape();
  const cLen = d.cabinLength;
  const cH = d.cabinHeight;
  const cHalf = cLen / 2;
  cabShape.moveTo(-cHalf, 0);
  cabShape.lineTo(cHalf, 0);
  cabShape.lineTo(cHalf - 0.36, cH);
  cabShape.lineTo(-cHalf + 0.56, cH);
  cabShape.closePath();

  const cabWidth = d.width * 0.78;
  const cabGeo = trackGeo(
    new THREE.ExtrudeGeometry(cabShape, {
      depth: cabWidth,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.04,
      bevelSegments: 2,
    })
  );
  cabGeo.translate(0, 0, -cabWidth / 2);
  cabGeo.rotateY(-Math.PI / 2);
  const cabinGlass = new THREE.Mesh(cabGeo, glassMat);
  cabinGlass.position.set(0, topY - 0.04, d.cabinOffsetZ);
  cabinGlass.renderOrder = 2;
  bodyGroup.add(cabinGlass);

  // Painted roof panel capping the glass cabin
  const roof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(cabWidth * 0.92, 0.06, cLen * 0.52)),
    paintMat
  );
  roof.position.set(0, topY + cH - 0.03, d.cabinOffsetZ + 0.1);
  roof.castShadow = true;
  bodyGroup.add(roof);

  // Roof accent strip / air scoop for hypercar & concept racer
  if (spec.category === 'Hypercar' || spec.category === 'Concept Racer') {
    const scoop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.26, 0.09, 0.85)),
      carbonMat
    );
    scoop.position.set(0, topY + cH + 0.03, d.cabinOffsetZ + 0.25);
    bodyGroup.add(scoop);
  }

  // 4. Interior Cockpit Leather Dashboard & Steering Wheel (for Cockpit Cam!)
  const dash = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(cabWidth * 0.86, 0.2, 0.36)),
    leatherMat
  );
  dash.position.set(0, topY + 0.12, d.cabinOffsetZ - cHalf + 0.42);
  bodyGroup.add(dash);

  const dashScreen = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.11, 0.02)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(customization.neonColor),
        toneMapped: false,
      })
    )
  );
  dashScreen.position.set(-0.28, topY + 0.16, d.cabinOffsetZ - cHalf + 0.56);
  dashScreen.rotation.x = -0.25;
  bodyGroup.add(dashScreen);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.34, topY + 0.18, d.cabinOffsetZ - cHalf + 0.68);
  const swRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.018, 8, 20)), leatherMat);
  const swBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.026, 0.02)), chromeMat);
  const swTopMark = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.03, 0.035, 0.03)),
    caliperMat
  );
  swTopMark.position.y = 0.14;
  steeringWheel.add(swRim, swBar, swTopMark);
  bodyGroup.add(steeringWheel);

  // Sculpted stitched leather sport seats
  [-0.36, 0.36].forEach((sx) => {
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.42, 0.36)), leatherMat);
    seat.position.set(sx, topY + 0.1, d.cabinOffsetZ + 0.25);
    bodyGroup.add(seat);
  });

  // 5. Hood vent & Front grille
  const hoodVent = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.42, 0.04, 0.55)),
    carbonMat
  );
  hoodVent.position.set(0, topY - 0.08, -halfL + d.hoodLength * 0.55);
  hoodVent.rotation.x = 0.14;
  bodyGroup.add(hoodVent);

  const grille = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.72, 0.16, 0.08)),
    carbonMat
  );
  grille.position.set(0, baseY + 0.18, -halfL - 0.01);
  bodyGroup.add(grille);

  // 6. Wing mirrors
  [-1, 1].forEach((side) => {
    const mirrorStem = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.06)), carbonMat);
    mirrorStem.position.set(side * (halfW - 0.04), topY + 0.06, d.cabinOffsetZ - cHalf + 0.45);
    const mirrorCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.09, 0.16)), paintMat);
    mirrorCap.position.set(side * (halfW + 0.06), topY + 0.09, d.cabinOffsetZ - cHalf + 0.47);
    bodyGroup.add(mirrorStem, mirrorCap);
  });

  // 7. Working Headlights + Volumetric Cones
  const headlightBeams: THREE.Mesh[] = [];
  const beamGeo = trackGeo(new THREE.ConeGeometry(2.8, 13, 16, 1, true));
  beamGeo.translate(0, -6.5, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.09,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  [-1, 1].forEach((side) => {
    const hl = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.08, 0.08)),
      headlightMat
    );
    hl.position.set(side * (halfW * 0.64), noseLowY + 0.04, -halfL - 0.02);
    hl.rotation.y = side * -0.18;
    bodyGroup.add(hl);

    // Front amber indicator strips
    const fInd = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.045, 0.08)),
      side < 0 ? leftIndMat : rightIndMat
    );
    fInd.position.set(side * (halfW * 0.84), noseLowY - 0.02, -halfL + 0.03);
    bodyGroup.add(fInd);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(side * (halfW * 0.64), noseLowY, -halfL - 0.1);
    beam.rotation.x = 0.08;
    bodyGroup.add(beam);
    headlightBeams.push(beam);
  });

  // 8. Rear LED Brake Light Bar, Reverse Lights, Indicators & Dual Exhaust
  const tailBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(d.width * 0.86, 0.09, 0.08)),
    brakeLightMat
  );
  tailBar.position.set(0, topY - 0.14, halfL + 0.02);
  bodyGroup.add(tailBar);

  [-1, 1].forEach((side) => {
    const rev = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.2, 0.06, 0.08)),
      reverseLightMat
    );
    rev.position.set(side * 0.34, topY - 0.28, halfL + 0.02);
    bodyGroup.add(rev);

    const rInd = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.06, 0.08)),
      side < 0 ? leftIndMat : rightIndMat
    );
    rInd.position.set(side * (halfW * 0.78), topY - 0.26, halfL + 0.02);
    bodyGroup.add(rInd);
  });

  // Exhaust tips & Nitro Flame Cones
  const nitroFlames: THREE.Mesh[] = [];
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.13, 1.35, 10));
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.68);
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  const exhaustOffsets = spec.isElectric ? [-0.36, 0.36] : [-0.46, -0.22, 0.22, 0.46];
  exhaustOffsets.forEach((ox) => {
    if (!spec.isElectric) {
      const pipe = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.18, 12)),
        chromeMat
      );
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ox, baseY + 0.16, halfL + 0.03);
      bodyGroup.add(pipe);
    }
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ox, baseY + 0.16, halfL + 0.08);
    flame.visible = false;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  });

  // 9. Rear Spoiler & Body Kit containers
  const spoilerGroup = new THREE.Group();
  spoilerGroup.add(
    buildSpoiler(customization.spoiler, d.width, topY, halfL - 0.22, paintMat, carbonMat, caliperMat)
  );
  bodyGroup.add(spoilerGroup);

  const bodyKitGroup = new THREE.Group();
  bodyKitGroup.add(buildBodyKit(customization.bodyKit, spec, carbonMat, paintMat));
  bodyGroup.add(bodyKitGroup);

  // 10. Grounded Contact Shadow & Neon Underglow
  const shadowPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(d.width * 1.48, d.length * 1.24)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      })
    )
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  const underglowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(customization.neonColor),
      map: textures.glowSprite,
      transparent: true,
      opacity: customization.neonEnabled ? 0.58 : 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const underglowMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(d.width * 1.45, d.length * 1.15)),
    underglowMat
  );
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.045;
  underglowMesh.visible = customization.neonEnabled;
  root.add(underglowMesh);

  // 11. Four Articulated Wheel Assemblies
  const wheels: VehicleRig['wheels'] = [];
  const wheelStyleGroups: THREE.Group[] = [];
  const tireGeo = trackGeo(
    new THREE.CylinderGeometry(d.wheelRadius, d.wheelRadius, d.wheelWidth, 24)
  );
  tireGeo.rotateZ(Math.PI / 2);

  const brakeDiscGeo = trackGeo(
    new THREE.CylinderGeometry(d.wheelRadius * 0.55, d.wheelRadius * 0.55, d.wheelWidth * 0.25, 16)
  );
  brakeDiscGeo.rotateZ(Math.PI / 2);
  const discMat = trackMat(new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.85, roughness: 0.3 }));

  const wheelPositions: Array<{ x: number; z: number; isFront: boolean; isRight: boolean }> = [
    { x: -d.trackWidth / 2, z: -d.wheelBase / 2, isFront: true, isRight: false },
    { x: d.trackWidth / 2, z: -d.wheelBase / 2, isFront: true, isRight: true },
    { x: -d.trackWidth / 2, z: d.wheelBase / 2, isFront: false, isRight: false },
    { x: d.trackWidth / 2, z: d.wheelBase / 2, isFront: false, isRight: true },
  ];

  wheelPositions.forEach((wp) => {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, d.wheelRadius, wp.z);
    const spin = new THREE.Group();

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spin.add(tire);

    const disc = new THREE.Mesh(brakeDiscGeo, discMat);
    spin.add(disc);

    const rimMount = new THREE.Group();
    if (!wp.isRight) {
      rimMount.rotation.y = Math.PI;
    }
    rimMount.add(buildRimGroup(customization.wheelStyle, d.wheelRadius, d.wheelWidth, rimMat, caliperMat));
    spin.add(rimMount);
    wheelStyleGroups.push(rimMount);

    // Fixed caliper mounted on pivot so it doesn't spin
    const caliper = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1, d.wheelRadius * 0.42, 0.16)),
      caliperMat
    );
    caliper.position.set(wp.isRight ? 0.06 : -0.06, d.wheelRadius * 0.16, d.wheelRadius * 0.34);
    pivot.add(caliper);

    pivot.add(spin);
    root.add(pivot);
    wheels.push({ pivot, spin, isFront: wp.isFront, baseY: d.wheelRadius });
  });

  const cockpitOffset = new THREE.Vector3(-0.34, topY + cH * 0.52, d.cabinOffsetZ + 0.08);
  const hoodOffset = new THREE.Vector3(0, topY + 0.24, -halfL + d.hoodLength * 0.65);

  const applyCustomization = (cust: VehicleCustomization) => {
    paintMat.color.set(cust.paintColor);
    paintMat.metalness = cust.paintFinish === 'matte' ? 0.25 : 0.85;
    paintMat.roughness = cust.paintFinish === 'matte' ? 0.62 : cust.paintFinish === 'gloss' ? 0.14 : 0.22;
    paintMat.clearcoat = cust.paintFinish === 'matte' ? 0.05 : 1.0;

    glassMat.opacity = Math.max(0.32, cust.windowTint);
    rimMat.color.set(cust.wheelColor);
    caliperMat.color.set(cust.neonColor);

    underglowMat.color.set(cust.neonColor);
    underglowMat.opacity = cust.neonEnabled ? 0.58 : 0;
    underglowMesh.visible = cust.neonEnabled;

    // Rebuild spoiler
    while (spoilerGroup.children.length > 0) spoilerGroup.remove(spoilerGroup.children[0]);
    spoilerGroup.add(buildSpoiler(cust.spoiler, d.width, topY, halfL - 0.22, paintMat, carbonMat, caliperMat));

    // Rebuild body kit
    while (bodyKitGroup.children.length > 0) bodyKitGroup.remove(bodyKitGroup.children[0]);
    bodyKitGroup.add(buildBodyKit(cust.bodyKit, spec, carbonMat, paintMat));

    // Rebuild rims
    wheelStyleGroups.forEach((mount) => {
      while (mount.children.length > 0) mount.remove(mount.children[0]);
      mount.add(buildRimGroup(cust.wheelStyle, d.wheelRadius, d.wheelWidth, rimMat, caliperMat));
    });
  };

  const setLights = (
    headlights: boolean,
    braking: boolean,
    reversing: boolean,
    leftInd: boolean,
    rightInd: boolean,
    blinkOn: boolean
  ) => {
    headlightMat.emissiveIntensity = headlights ? 3.4 : 0.2;
    headlightBeams.forEach((b) => {
      b.visible = headlights;
    });
    brakeLightMat.emissiveIntensity = braking ? 5.2 : headlights ? 1.45 : 0.6;
    reverseLightMat.emissiveIntensity = reversing ? 3.4 : 0.0;
    leftIndMat.emissiveIntensity = leftInd && blinkOn ? 3.8 : 0.0;
    rightIndMat.emissiveIntensity = rightInd && blinkOn ? 3.8 : 0.0;
  };

  const setNitroVisual = (active: boolean, intensity: number) => {
    nitroFlames.forEach((fl, idx) => {
      fl.visible = active;
      if (active) {
        const flicker = 0.78 + Math.sin(performance.now() * 0.04 + idx * 1.7) * 0.28;
        fl.scale.set(0.9, 0.9, (0.65 + intensity * 0.8) * flicker);
      }
    });
  };

  return {
    root,
    bodyGroup,
    wheels,
    steeringWheel,
    headlightMeshes: [headlightMat],
    headlightBeams,
    brakeLightMat,
    reverseLightMat,
    leftIndMat,
    rightIndMat,
    nitroFlames,
    underglowMat,
    underglowMesh,
    paintMat,
    glassMat,
    rimMat,
    spoilerGroup,
    bodyKitGroup,
    wheelStyleGroups,
    cockpitOffset,
    hoodOffset,
    spec,
    applyCustomization,
    setLights,
    setNitroVisual,
    dispose: () => {
      disposables.forEach((item) => item.dispose());
    },
  };
}

/** Lightweight traffic vehicle mesh (composite 6-part group) */
export function buildTrafficCarMesh(colorHex: string, isTruck = false): {
  group: THREE.Group;
  brakeMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  wheels: THREE.Mesh[];
} {
  const g = new THREE.Group();
  const len = isTruck ? 5.6 : 4.3;
  const wid = isTruck ? 2.1 : 1.88;
  const bodyH = isTruck ? 0.95 : 0.62;

  const paint = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.72,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#0b1220',
    metalness: 0.2,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111418', roughness: 0.92, metalness: 0.03 });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ff1e2e',
    emissiveIntensity: 1.2,
    toneMapped: false,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    emissive: '#e0f2fe',
    emissiveIntensity: 2.4,
    toneMapped: false,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(wid, bodyH, len), paint);
  body.position.y = 0.36 + bodyH / 2;
  body.castShadow = true;
  g.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(wid * 0.84, isTruck ? 0.72 : 0.52, isTruck ? 3.2 : 2.1),
    glass
  );
  cabin.position.set(0, 0.36 + bodyH + (isTruck ? 0.34 : 0.24), isTruck ? -0.4 : 0.15);
  g.add(cabin);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.86, 0.12, 0.08), brakeMat);
  tail.position.set(0, 0.36 + bodyH * 0.68, len / 2 + 0.02);
  g.add(tail);

  const head = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.82, 0.1, 0.08), headMat);
  head.position.set(0, 0.36 + bodyH * 0.55, -len / 2 - 0.02);
  g.add(head);

  const wheels: THREE.Mesh[] = [];
  const wGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12);
  wGeo.rotateZ(Math.PI / 2);
  [
    [-wid / 2, -len * 0.3],
    [wid / 2, -len * 0.3],
    [-wid / 2, len * 0.3],
    [wid / 2, len * 0.3],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wGeo, tireMat);
    w.position.set(wx, 0.36, wz);
    g.add(w);
    wheels.push(w);
  });

  return { group: g, brakeMat, headMat, wheels };
}
