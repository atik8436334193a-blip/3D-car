import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { DISTRICTS, RECHARGE_STATIONS } from './catalog';
import { ProceduralTexturePack } from './textures';
import { SurfaceType } from './types';

export interface RoadRect {
  x: number;
  z: number;
  w: number;
  l: number;
  surface: SurfaceType;
  y?: number;
}

export interface BuildingCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
}

export interface TrafficSignalState {
  id: string;
  x: number;
  z: number;
  phase: 'ns_green' | 'ew_green';
  nsLightMats: THREE.MeshBasicMaterial[];
  ewLightMats: THREE.MeshBasicMaterial[];
}

export class WorldManager {
  public group = new THREE.Group();
  public roadRects: RoadRect[] = [];
  public colliders: BuildingCollider[] = [];
  public emissiveMats: THREE.MeshStandardMaterial[] = [];
  public roadMats: THREE.MeshStandardMaterial[] = [];
  public sunbeamMats: THREE.MeshBasicMaterial[] = [];
  public puddleAreas: Array<{ x: number; z: number; rx: number; rz: number }> = [];
  public signals: TrafficSignalState[] = [];
  public oceanMesh!: THREE.Mesh;
  public worldRadius = 640;

  private oceanUniformTime = { value: 0 };
  private signalTimer = 0;
  private rechargeRings: THREE.Mesh[] = [];
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(textures: ProceduralTexturePack, isSoftwareGl: boolean) {
    this.buildTerrainAndOcean(textures);
    this.buildRoadNetwork(textures);
    this.buildRainPuddles(isSoftwareGl);
    this.buildDowntownDistrict(textures);
    this.buildVolumetricSunbeams(textures);
    this.buildHighwayBridge(textures);
    this.buildTunnelAndMountain(textures);
    this.buildAirport(textures);
    this.buildIndustrial(textures);
    this.buildResidential(textures);
    this.buildRacingCircuit(textures);
    this.buildParkingGarage(textures);
    this.buildRechargeStations();
    this.buildMiamiPalms(textures, isSoftwareGl);
    this.buildFoliageAndLights(isSoftwareGl);
    this.buildTrafficSignals();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposables.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposables.push(m);
    return m;
  }

  private addCollider(x: number, z: number, w: number, d: number, height: number): void {
    this.colliders.push({ x, z, halfW: w / 2, halfD: d / 2, height });
  }

  private buildTerrainAndOcean(textures: ProceduralTexturePack): void {
    // Broad landmass extending beyond playable boundary
    const landMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.grassMap,
        roughness: 0.92,
        metalness: 0.04,
      })
    );
    const land = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1480, 1480)), landMat);
    land.rotation.x = -Math.PI / 2;
    land.position.y = 0;
    land.receiveShadow = true;
    this.group.add(land);

    // Urban concrete apron covering central city
    const apronMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteMap,
        roughness: 0.88,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    textures.concreteMap.repeat.set(22, 22);
    const apron = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(520, 480)), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, 0.015, 0);
    apron.receiveShadow = true;
    this.group.add(apron);

    // Eastern beach sand strip
    const sandMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.sandMap,
        roughness: 0.96,
        metalness: 0.02,
      })
    );
    const beach = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(240, 1180)), sandMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(540, 0.02, 80);
    beach.receiveShadow = true;
    this.group.add(beach);

    // Southern waterfront beach edge
    const southBeach = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1480, 190)), sandMat);
    southBeach.rotation.x = -Math.PI / 2;
    southBeach.position.set(0, 0.018, 560);
    this.group.add(southBeach);

    // Ocean water sheet wrapping outer east & south horizon
    const oceanMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#074e6c',
        roughness: 0.14,
        metalness: 0.65,
      })
    );
    oceanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.oceanUniformTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed.z += sin(position.x * 0.03 + uTime * 1.4) * 0.35 + cos(position.y * 0.04 + uTime * 1.1) * 0.25;`
        );
    };
    this.oceanMesh = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(2800, 2800, 24, 24)), oceanMat);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.set(600, -0.55, 600);
    this.group.add(this.oceanMesh);

    // Actual east & south bay water strips right alongside the beach
    const eastBay = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(900, 2400)), oceanMat);
    eastBay.rotation.x = -Math.PI / 2;
    eastBay.position.set(1060, 0.04, 150);
    this.group.add(eastBay);

    const southBay = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(2400, 900)), oceanMat);
    southBay.rotation.x = -Math.PI / 2;
    southBay.position.set(150, 0.04, 1060);
    this.group.add(southBay);

    // Perimeter distant mountain ring so outdoor map feels vast, never a box wall
    const mtnMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#232c38',
        roughness: 0.92,
        metalness: 0.06,
      })
    );
    const mtnGeo = this.trackGeo(new THREE.ConeGeometry(1, 1, 7));
    const count = 44;
    const mtnInst = new THREE.InstancedMesh(mtnGeo, mtnMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      // Leave coastal southeast side open to the ocean horizon
      const dist = Math.cos(a) > 0.35 && Math.sin(a) > 0.2 ? 980 : 690 + (i % 5) * 42;
      const sx = 65 + (i % 4) * 30;
      const sy = 55 + ((i * 17) % 85);
      dummy.position.set(Math.cos(a) * dist, sy * 0.42 - 4, Math.sin(a) * dist);
      dummy.scale.set(sx, sy, sx * 0.9);
      dummy.rotation.y = i * 1.1;
      dummy.updateMatrix();
      mtnInst.setMatrixAt(i, dummy.matrix);
    }
    mtnInst.instanceMatrix.needsUpdate = true;
    mtnInst.computeBoundingSphere();
    this.group.add(mtnInst);
  }

  private addRoadSegment(
    x: number,
    z: number,
    w: number,
    l: number,
    mat: THREE.Material,
    surface: SurfaceType,
    yOffset = 0.05
  ): THREE.Mesh {
    const isAlongX = w > l;
    const g = this.trackGeo(new THREE.PlaneGeometry(w, l));
    // Repeat UVs cleanly along road direction
    const uvAttr = g.attributes.uv as THREE.BufferAttribute;
    const repeatLen = Math.max(w, l) / 26;
    for (let i = 0; i < uvAttr.count; i++) {
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      if (isAlongX) {
        uvAttr.setXY(i, v, u * repeatLen);
      } else {
        uvAttr.setXY(i, u, v * repeatLen);
      }
    }
    uvAttr.needsUpdate = true;

    const m = new THREE.Mesh(g, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, yOffset, z);
    m.receiveShadow = true;
    this.group.add(m);
    this.roadRects.push({ x, z, w, l, surface, y: yOffset });
    return m;
  }

  private buildRoadNetwork(textures: ProceduralTexturePack): void {
    const asphMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.asphaltMap,
        roughnessMap: textures.asphaltRoughness,
        normalMap: textures.asphaltNormal,
        normalScale: new THREE.Vector2(1.5, 1.5),
        bumpMap: textures.asphaltBump,
        bumpScale: 0.03,
        roughness: 0.5,
        metalness: 0.14,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const hwyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.highwayMap,
        roughnessMap: textures.asphaltRoughness,
        normalMap: textures.asphaltNormal,
        normalScale: new THREE.Vector2(1.55, 1.55),
        bumpMap: textures.asphaltBump,
        bumpScale: 0.03,
        roughness: 0.44,
        metalness: 0.16,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    this.roadMats.push(asphMat, hwyMat);

    // Main Downtown north-south avenues
    this.addRoadSegment(0, -100, 26, 860, hwyMat, 'highway', 0.06); // Central axis thru tunnel to highway
    this.addRoadSegment(-180, -40, 22, 680, asphMat, 'asphalt', 0.05);
    this.addRoadSegment(180, -40, 22, 680, asphMat, 'asphalt', 0.05);

    // Main east-west boulevards
    this.addRoadSegment(0, 0, 720, 22, asphMat, 'asphalt', 0.052);
    this.addRoadSegment(0, -140, 720, 22, asphMat, 'asphalt', 0.052);
    this.addRoadSegment(0, 140, 720, 22, asphMat, 'asphalt', 0.052);

    // Outer Highway Loop (south viaduct, east coast road, north mountain road)
    this.addRoadSegment(0, 300, 740, 30, hwyMat, 'highway', 0.065);
    this.addRoadSegment(340, -60, 26, 740, hwyMat, 'highway', 0.06); // Coastal Road
    this.addRoadSegment(0, -420, 820, 24, asphMat, 'asphalt', 0.055); // North Forest/Mountain Road
    this.addRoadSegment(-340, 40, 24, 620, asphMat, 'asphalt', 0.055); // West Connector
  }

  private buildDowntownDistrict(textures: ProceduralTexturePack): void {
    const blockCoords: Array<{ x: number; z: number; w: number; d: number }> = [
      // Central ring of futuristic skyscrapers flanking the wide boulevards
      { x: -90, z: -70, w: 48, d: 48 },
      { x: 90, z: -70, w: 48, d: 48 },
      { x: -90, z: 70, w: 46, d: 46 },
      { x: 90, z: 70, w: 46, d: 46 },
      // Secondary mid-town towers
      { x: -90, z: -210, w: 44, d: 40 },
      { x: 90, z: -210, w: 44, d: 40 },
      { x: -90, z: 215, w: 48, d: 42 },
      { x: 90, z: 215, w: 48, d: 42 },
      { x: -245, z: -70, w: 38, d: 42 },
      { x: 245, z: 70, w: 38, d: 42 },
    ];

    const skyMats = textures.skyscraperMaps.map((map, i) => {
      const m = this.trackMat(
        new THREE.MeshStandardMaterial({
          map,
          emissiveMap: textures.skyscraperEmissive[i],
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 1.25,
          roughness: 0.25,
          metalness: 0.72,
        })
      );
      this.emissiveMats.push(m);
      return m;
    });

    const accentTrim = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: new THREE.Color('#06b6d4'),
        emissiveIntensity: 1.6,
        roughness: 0.3,
        metalness: 0.8,
      })
    );
    const accentAmber = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 1.4,
        roughness: 0.3,
        metalness: 0.8,
      })
    );
    this.emissiveMats.push(accentTrim, accentAmber);

    const podiumMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55, metalness: 0.55 })
    );

    blockCoords.forEach((b, idx) => {
      // Leave space for Recharge Hub at (52, -60)
      if (Math.abs(b.x - 90) < 2 && Math.abs(b.z + 70) < 2) {
        const towerH = 92;
        const tower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(30, towerH, 30)), skyMats[idx % 3]);
        tower.position.set(108, towerH / 2, -72);
        tower.castShadow = true;
        tower.receiveShadow = true;
        this.group.add(tower);
        this.addCollider(108, -72, 30, 30, towerH);

        const spire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.4, 2.2, 22, 8)), accentTrim);
        spire.position.set(108, towerH + 11, -72);
        this.group.add(spire);
        return;
      }

      const g = new THREE.Group();
      const baseH = 9 + (idx % 3) * 3;
      const mainH = 48 + ((idx * 23) % 68);
      const mat = skyMats[idx % skyMats.length];

      // Stepped architectural podium
      const podium = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(b.w, baseH, b.d)), podiumMat);
      podium.position.y = baseH / 2;
      podium.receiveShadow = true;
      g.add(podium);

      // Main glass tower shaft
      const tw = b.w * 0.72;
      const td = b.d * 0.72;
      const shaft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(tw, mainH, td)), mat);
      shaft.position.y = baseH + mainH / 2;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      g.add(shaft);

      // Upper setback crown
      const crownH = 14 + (idx % 3) * 6;
      const crown = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(tw * 0.65, crownH, td * 0.65)), mat);
      crown.position.y = baseH + mainH + crownH / 2;
      g.add(crown);

      // Glowing cornice band & corner signage strip
      const band = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(tw + 0.8, 1.2, td + 0.8)),
        idx % 2 === 0 ? accentTrim : accentAmber
      );
      band.position.y = baseH + mainH - 1.5;
      g.add(band);

      const spire = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.25, 1.1, 18, 6)),
        idx % 2 === 0 ? accentTrim : accentAmber
      );
      spire.position.y = baseH + mainH + crownH + 9;
      g.add(spire);

      g.position.set(b.x, 0, b.z);
      this.group.add(g);
      this.addCollider(b.x, b.z, b.w, b.d, baseH + mainH);
    });

    // Futuristic Neon Light Arches spanning the central avenue
    const archMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.85, roughness: 0.25 })
    );
    const archGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#06b6d4' })
    );
    [-190, -80, 60, 190].forEach((az) => {
      const arch = new THREE.Group();
      [-15, 15].forEach((ax) => {
        const leg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.6, 12.5, 1.8)), archMat);
        leg.position.set(ax, 6.25, 0);
        arch.add(leg);
        this.addCollider(ax, az, 1.6, 1.8, 12.5);
      });
      const beam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(32.2, 1.4, 2.0)), archMat);
      beam.position.set(0, 12.5, 0);
      const neonStrip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(28.5, 0.35, 2.2)), archGlowMat);
      neonStrip.position.set(0, 11.75, 0);
      arch.add(beam, neonStrip);
      arch.position.set(0, 0, az);
      this.group.add(arch);
    });
  }

  private buildHighwayBridge(_textures: ProceduralTexturePack): void {
    // Grand futuristic suspension bridge arch framing the southern highway viaduct (z = 300)
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.85, roughness: 0.28 })
    );
    const cableMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0ea5e9',
        emissiveIntensity: 0.9,
        metalness: 0.6,
        roughness: 0.3,
      })
    );
    this.emissiveMats.push(cableMat);

    // Barrier side rails along bridge span
    [-15.8, 15.8].forEach((offsetZ) => {
      const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(360, 1.2, 0.9)), steelMat);
      rail.position.set(0, 0.6, 300 + offsetZ);
      this.group.add(rail);
      this.addCollider(0, 300 + offsetZ, 360, 0.9, 1.2);
    });

    // Twin iconic bridge pylons
    [-95, 95].forEach((px) => {
      const pylon = new THREE.Group();
      [-17, 17].forEach((pz) => {
        const leg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 52, 3.8)), steelMat);
        leg.position.set(0, 26, pz);
        leg.castShadow = true;
        pylon.add(leg);
        this.addCollider(px, 300 + pz, 3.8, 3.8, 52);
      });
      const crossTop = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.2, 3.4, 37)), steelMat);
      crossTop.position.set(0, 48, 0);
      const crossMid = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.6, 2.2, 36)), cableMat);
      crossMid.position.set(0, 24, 0);
      pylon.add(crossTop, crossMid);
      pylon.position.set(px, 0, 300);
      this.group.add(pylon);
    });

    // Sweeping cable ribs spanning between pylons
    for (let i = -16; i <= 16; i++) {
      const x = i * 10;
      const curveY = 48 - Math.cos((x / 180) * Math.PI) * 26;
      [-16.8, 16.8].forEach((pz) => {
        const hanger = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, Math.max(4, curveY), 6)),
          cableMat
        );
        hanger.position.set(x, curveY / 2, 300 + pz);
        this.group.add(hanger);
      });
    }
  }

  private buildTunnelAndMountain(textures: ProceduralTexturePack): void {
    // North Ridge Mountain mass framing the illuminated underground tunnel (x=0, z=-310..-360)
    const rockMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2d3748',
        roughness: 0.9,
        metalness: 0.08,
      })
    );
    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteMap,
        roughness: 0.8,
        metalness: 0.15,
      })
    );
    const stripMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#a855f7' })
    );

    // Tunnel walls & roof slab (wide 28m bore so player drives cleanly through)
    const tunnelLen = 96;
    const tunnelZ = -315;
    [-16, 16].forEach((sideX) => {
      const wall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5, 11, tunnelLen)), concreteMat);
      wall.position.set(sideX, 5.5, tunnelZ);
      this.group.add(wall);
      this.addCollider(sideX, tunnelZ, 5, tunnelLen, 11);
    });
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(38, 10, tunnelLen)), rockMat);
    roof.position.set(0, 16, tunnelZ);
    this.group.add(roof);

    // Flank mountain shoulders
    [-68, 68].forEach((mx) => {
      const peak = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(54, 46, 7)), rockMat);
      peak.position.set(mx, 21, tunnelZ);
      peak.castShadow = true;
      this.group.add(peak);
      this.addCollider(mx, tunnelZ, 48, 48, 40);
    });

    // Illuminated ribs inside tunnel
    for (let z = tunnelZ - 42; z <= tunnelZ + 42; z += 14) {
      const rib = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(27.5, 0.35, 0.6)), stripMat);
      rib.position.set(0, 10.6, z);
      this.group.add(rib);
    }
  }

  private buildAirport(textures: ProceduralTexturePack): void {
    const rwyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.runwayMap,
        roughness: 0.7,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    this.roadMats.push(rwyMat);

    // Long wide runway centered at x=420, z=-240
    this.addRoadSegment(420, -240, 44, 380, rwyMat, 'highway', 0.055);

    // Control Tower
    const towerMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4, metalness: 0.55 })
    );
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0ea5e9',
        emissive: '#38bdf8',
        emissiveIntensity: 0.85,
        roughness: 0.15,
        metalness: 0.85,
      })
    );
    this.emissiveMats.push(glassMat);

    const ctStem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.6, 5.2, 34, 8)), towerMat);
    ctStem.position.set(478, 17, -230);
    const ctCab = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(9, 6, 8, 8)), glassMat);
    ctCab.position.set(478, 37, -230);
    const ctRoof = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(10.5, 9.5, 2, 8)), towerMat);
    ctRoof.position.set(478, 42, -230);
    this.group.add(ctStem, ctCab, ctRoof);
    this.addCollider(478, -230, 12, 12, 42);

    // Airport hangars
    [-310, -150].forEach((hz) => {
      const hMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(36, 14, 46)), towerMat);
      hMesh.position.set(492, 7, hz);
      hMesh.castShadow = true;
      this.group.add(hMesh);
      this.addCollider(492, hz, 36, 46, 14);
    });

    // Runway edge lights (InstancedMesh)
    const bulbGeo = this.trackGeo(new THREE.BoxGeometry(0.6, 0.8, 0.6));
    const bulbMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b' }));
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, 32);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let z = -420; z <= -60; z += 24) {
      if (idx < 32) {
        dummy.position.set(396, 0.4, z);
        dummy.updateMatrix();
        bulbs.setMatrixAt(idx++, dummy.matrix);
      }
      if (idx < 32) {
        dummy.position.set(444, 0.4, z);
        dummy.updateMatrix();
        bulbs.setMatrixAt(idx++, dummy.matrix);
      }
    }
    bulbs.instanceMatrix.needsUpdate = true;
    bulbs.computeBoundingSphere();
    this.group.add(bulbs);
  }

  private buildIndustrial(textures: ProceduralTexturePack): void {
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.62, metalness: 0.65 })
    );
    const siloMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteMap,
        color: '#94a3b8',
        roughness: 0.55,
        metalness: 0.45,
      })
    );
    const contMats = [
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.7 })),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.7 })),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.75 })),
    ];

    // Storage silos
    [
      [-430, 195],
      [-430, 235],
      [-430, 275],
    ].forEach(([sx, sz]) => {
      const silo = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(12, 12, 32, 14)), siloMat);
      silo.position.set(sx, 16, sz);
      silo.castShadow = true;
      this.group.add(silo);
      this.addCollider(sx, sz, 24, 24, 32);
    });

    // Stacked shipping containers
    [
      [-285, 195],
      [-285, 222],
      [-370, 210],
      [-370, 245],
    ].forEach(([cx, cz], i) => {
      const c1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16, 4.2, 6)), contMats[i % 3]);
      c1.position.set(cx, 2.1, cz);
      const c2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16, 4.2, 6)), contMats[(i + 1) % 3]);
      c2.position.set(cx, 6.3, cz);
      this.group.add(c1, c2);
      this.addCollider(cx, cz, 16, 6, 8.4);
    });

    // Gantry crane silhouette
    const crane = new THREE.Group();
    [-12, 12].forEach((ox) => {
      const leg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.2, 34, 2.2)), steelMat);
      leg.position.set(ox, 17, 0);
      crane.add(leg);
    });
    const boom = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(46, 2.8, 3.2)), contMats[0]);
    boom.position.set(0, 34, 0);
    crane.add(boom);
    crane.position.set(-395, 0, 175);
    this.group.add(crane);
  }

  private buildResidential(_textures: ProceduralTexturePack): void {
    const wallMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72, metalness: 0.1 })
    );
    const roofMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.45 })
    );
    const winMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#fbbf24',
        emissiveIntensity: 0.9,
      })
    );
    this.emissiveMats.push(winMat);

    const villas = [
      [230, -255],
      [285, -255],
      [230, -200],
      [285, -200],
      [230, -320],
      [285, -320],
    ];
    villas.forEach(([vx, vz], i) => {
      const g = new THREE.Group();
      const lower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(22, 6, 16)), wallMat);
      lower.position.y = 3;
      const upper = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(15, 5, 13)), roofMat);
      upper.position.set(i % 2 === 0 ? -3 : 3, 8.5, 0);
      const glow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12, 2.6, 16.2)), winMat);
      glow.position.set(0, 3.2, 0);
      g.add(lower, upper, glow);
      g.position.set(vx, 0, vz);
      this.group.add(g);
      this.addCollider(vx, vz, 22, 16, 11);
    });
  }

  private buildRacingCircuit(textures: ProceduralTexturePack): void {
    const cirMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.circuitMap,
        roughness: 0.58,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    this.roadMats.push(cirMat);

    // Clean rectangular motorsport track with wide sweeping run-off (centered x=-410, z=-140)
    this.addRoadSegment(-410, -240, 210, 28, cirMat, 'circuit', 0.06);
    this.addRoadSegment(-410, -40, 210, 28, cirMat, 'circuit', 0.06);
    this.addRoadSegment(-505, -140, 28, 228, cirMat, 'circuit', 0.06);
    this.addRoadSegment(-315, -140, 28, 228, cirMat, 'circuit', 0.06);

    // Start/Finish gantry
    const gantryMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.7, roughness: 0.3 })
    );
    const redGlow = this.trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    [-16, 16].forEach((sz) => {
      const post = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2, 10, 2)), gantryMat);
      post.position.set(-410, 5, -240 + sz);
      this.group.add(post);
    });
    const header = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.2, 2.2, 34)), gantryMat);
    header.position.set(-410, 9.5, -240);
    const strip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.4, 0.5, 30)), redGlow);
    strip.position.set(-410, 8.3, -240);
    this.group.add(header, strip);

    // Trackside Grandstand
    const stand = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(68, 12, 16)), gantryMat);
    stand.position.set(-410, 6, -276);
    this.group.add(stand);
    this.addCollider(-410, -276, 68, 16, 12);
  }

  private buildParkingGarage(textures: ProceduralTexturePack): void {
    const concMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteMap,
        roughness: 0.75,
        metalness: 0.15,
      })
    );
    const neonMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));

    const px = -245;
    const pz = 70;
    const g = new THREE.Group();
    for (let floor = 0; floor < 4; floor++) {
      const slab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(40, 1.1, 32)), concMat);
      slab.position.y = floor * 5.2 + 0.55;
      g.add(slab);
      const lip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(40.4, 0.25, 32.4)), neonMat);
      lip.position.y = floor * 5.2 + 1.1;
      g.add(lip);
    }
    [-18, 0, 18].forEach((cx) => {
      [-14, 14].forEach((cz) => {
        const col = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.8, 16.5, 1.8)), concMat);
        col.position.set(cx, 8.25, cz);
        g.add(col);
      });
    });
    g.position.set(px, 0, pz);
    this.group.add(g);
    this.addCollider(px, pz, 40, 32, 18);
  }

  private buildRechargeStations(): void {
    const canopyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.85, roughness: 0.22 })
    );
    const padMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );

    RECHARGE_STATIONS.forEach((st) => {
      const g = new THREE.Group();
      const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(18, 0.9, 12)), canopyMat);
      roof.position.y = 6.2;
      g.add(roof);

      const trim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(18.4, 0.28, 12.4)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: '#10b981' }))
      );
      trim.position.y = 5.75;
      g.add(trim);

      [-7.5, 7.5].forEach((px) => {
        const pillar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.9, 6.2, 0.9)), canopyMat);
        pillar.position.set(px, 3.1, 0);
        g.add(pillar);
      });

      const ring = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(3.8, 4.4, 28)), padMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.09;
      g.add(ring);
      this.rechargeRings.push(ring);

      g.position.set(st.x, 0, st.z);
      this.group.add(g);
    });
  }

  private buildFoliageAndLights(isSoftwareGl: boolean): void {
    // Pine trees along mountain forest & residential edges + palms on beach
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.35, 0.55, 4.2, 6));
    const trunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#452c1e', roughness: 0.95 }));
    const foliageGeo = this.trackGeo(new THREE.ConeGeometry(2.6, 7.8, 6));
    const foliageMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e4d3b', roughness: 0.85 }));

    const treePositions: Array<[number, number, number]> = [];
    // Forest north
    for (let i = 0; i < (isSoftwareGl ? 60 : 90); i++) {
      const tx = -420 + ((i * 73) % 720);
      const tz = -475 - ((i * 31) % 105);
      if (Math.abs(tx) < 28) continue;
      treePositions.push([tx, tz, 0.9 + (i % 5) * 0.14]);
    }
    // Coastal palms / pines
    for (let i = 0; i < 24; i++) {
      const tx = 385 + (i % 2) * 30;
      const tz = -10 + i * 24;
      treePositions.push([tx, tz, 0.95 + (i % 3) * 0.15]);
    }
    // Residential avenue trees
    for (let i = 0; i < 16; i++) {
      treePositions.push([205, -340 + i * 20, 0.85]);
      treePositions.push([312, -340 + i * 20, 0.85]);
    }

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const crowns = new THREE.InstancedMesh(foliageGeo, foliageMat, treePositions.length);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    treePositions.forEach(([x, z, sc], i) => {
      dummy.position.set(x, 2.1 * sc, z);
      dummy.scale.set(sc, sc, sc);
      dummy.rotation.y = i * 0.9;
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 6.2 * sc, z);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      tint.setHSL(0.4 + ((i % 7) - 3) * 0.015, 0.42, 0.25 + (i % 4) * 0.04);
      crowns.setColorAt(i, tint);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    this.group.add(trunks, crowns);

    // Streetlight poles along central boulevards (InstancedMesh)
    const poleGeo = this.trackGeo(new THREE.BoxGeometry(0.45, 9.5, 0.45));
    const lampGeo = this.trackGeo(new THREE.BoxGeometry(2.8, 0.35, 0.8));
    const poleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.8, roughness: 0.35 }));
    const lampMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#7dd3fc' }));

    const lightCoords: Array<[number, number, number]> = [];
    for (let z = -260; z <= 260; z += 48) {
      if (Math.abs(z) < 20 || Math.abs(z - 140) < 18 || Math.abs(z + 140) < 18) continue;
      lightCoords.push([-14.5, z, 0]);
      lightCoords.push([14.5, z, Math.PI]);
    }
    for (let x = -280; x <= 280; x += 56) {
      if (Math.abs(x) < 24 || Math.abs(x - 180) < 20 || Math.abs(x + 180) < 20) continue;
      lightCoords.push([x, 283, Math.PI / 2]);
      lightCoords.push([x, 317, -Math.PI / 2]);
    }

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lightCoords.length);
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, lightCoords.length);
    lightCoords.forEach(([x, z, rot], i) => {
      dummy.position.set(x, 4.75, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      const dirX = Math.cos(rot) * 1.4;
      const dirZ = -Math.sin(rot) * 1.4;
      dummy.position.set(x + dirX, 9.5, z + dirZ);
      dummy.updateMatrix();
      lamps.setMatrixAt(i, dummy.matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    lamps.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    lamps.computeBoundingSphere();
    this.group.add(poles, lamps);
  }

  private buildTrafficSignals(): void {
    const intersections: Array<[number, number, string]> = [
      [0, 0, 'central'],
      [0, 140, 'south'],
      [0, -140, 'north'],
      [180, 0, 'east'],
      [-180, 0, 'west'],
    ];

    const poleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.75, roughness: 0.3 }));
    intersections.forEach(([ix, iz, id]) => {
      const nsMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#10b981' }));
      const ewMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));

      const g = new THREE.Group();
      const post = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.6, 8.2, 0.6)), poleMat);
      post.position.set(14.5, 4.1, 14.5);
      const arm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10, 0.45, 0.45)), poleMat);
      arm.position.set(10, 8, 14.5);
      const nsLamp = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.1, 0.55, 0.5)), nsMat);
      nsLamp.position.set(7.5, 7.6, 14.9);
      const ewLamp = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.5, 0.55, 1.1)), ewMat);
      ewLamp.position.set(14.8, 7.6, 13.8);
      g.add(post, arm, nsLamp, ewLamp);
      g.position.set(ix, 0, iz);
      this.group.add(g);

      this.signals.push({
        id,
        x: ix,
        z: iz,
        phase: 'ns_green',
        nsLightMats: [nsMat],
        ewLightMats: [ewMat],
      });
    });
  }

  private buildRainPuddles(isSoftwareGl: boolean): void {
    // Organic post-rain planar reflection puddles along the hero Miami boulevard ("It rained an hour ago")
    const specs: Array<{ x: number; z: number; rx: number; rz: number }> = [
      { x: -3.2, z: 22, rx: 6.2, rz: 13.5 },
      { x: 4.5, z: -16, rx: 5.8, rz: 14.2 },
      { x: -2.5, z: -64, rx: 6.8, rz: 15.0 },
      { x: 2.8, z: 74, rx: 6.4, rz: 12.5 },
      { x: -4.0, z: -115, rx: 5.6, rz: 11.8 },
    ];
    this.puddleAreas = specs;

    specs.forEach((p, idx) => {
      const shape = new THREE.Shape();
      const segs = 18;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const wob = 1 + Math.sin(a * 3 + idx * 1.4) * 0.16 + Math.cos(a * 2 - idx) * 0.12;
        const px = Math.cos(a) * p.rx * wob;
        const py = Math.sin(a) * p.rz * wob;
        if (i === 0) shape.moveTo(px, py);
        else shape.lineTo(px, py);
      }
      const geo = this.trackGeo(new THREE.ShapeGeometry(shape));

      if (!isSoftwareGl) {
        // Real-time planar mirror reflection puddle
        const reflector = new Reflector(geo, {
          clipBias: 0.004,
          textureWidth: 512,
          textureHeight: 512,
          color: 0x7c97aa,
        });
        reflector.rotation.x = -Math.PI / 2;
        reflector.position.set(p.x, 0.088, p.z);
        this.group.add(reflector);
        // Subtle translucent dark water tint rim blending puddle into wet asphalt
        const filmMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: '#0e2230',
            roughness: 0.06,
            metalness: 0.9,
            transparent: true,
            opacity: 0.34,
            depthWrite: false,
          })
        );
        const film = new THREE.Mesh(geo, filmMat);
        film.rotation.x = -Math.PI / 2;
        film.position.set(p.x, 0.095, p.z);
        this.group.add(film);
      } else {
        // Fast mirror-sheen puddle fallback on software WebGL
        const fallbackMat = this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: '#1b384d',
            roughness: 0.04,
            metalness: 0.92,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
            transparent: true,
            opacity: 0.78,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3,
          })
        );
        const puddle = new THREE.Mesh(geo, fallbackMat);
        puddle.rotation.x = -Math.PI / 2;
        puddle.position.set(p.x, 0.09, p.z);
        this.group.add(puddle);
      }
    });
  }

  private buildVolumetricSunbeams(textures: ProceduralTexturePack): void {
    // Diagonal volumetric god-ray light shafts slicing between Downtown skyscrapers
    const shaftCoords: Array<[number, number, number, number]> = [
      [18, 2, -26, 26],
      [24, -44, -22, 30],
      [-20, 48, -24, 24],
      [16, -98, -28, 32],
      [20, 96, -24, 28],
    ];
    shaftCoords.forEach(([x, z, w, h], idx) => {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#fde68a',
          alphaMap: textures.sunbeamAlpha,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        })
      );
      this.sunbeamMats.push(mat);

      const g = new THREE.Group();
      const geo = this.trackGeo(new THREE.PlaneGeometry(Math.abs(w), h * 2.2));
      const p1 = new THREE.Mesh(geo, mat);
      const p2 = new THREE.Mesh(geo, mat);
      p2.rotation.y = Math.PI / 3;
      g.add(p1, p2);
      g.position.set(x, h * 0.85, z);
      g.rotation.z = 0.42;
      g.rotation.x = 0.16 + (idx % 2) * 0.06;
      this.group.add(g);
    });
  }

  private buildMiamiPalms(textures: ProceduralTexturePack, isSoftwareGl: boolean): void {
    // Alpha-mapped cutout palm fronds lining the hero Miami boulevard & coast
    const trunkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#6b5344', roughness: 0.94, metalness: 0.04 })
    );
    const frondMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.palmFrondMap,
        alphaMap: textures.palmFrondAlpha,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.65,
        metalness: 0.05,
      })
    );

    // Curved drooping palm frond geometry (segments bend naturally down)
    const frondGeo = this.trackGeo(new THREE.PlaneGeometry(2.5, 4.8, 1, 6));
    const pos = frondGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = (y + 2.4) / 4.8; // 0 = base, 1 = tip
      pos.setY(i, t * 4.2);
      pos.setZ(i, -t * t * 1.9);
    }
    frondGeo.computeVertexNormals();

    const palmCoords: Array<[number, number, number]> = [];
    // Downtown Miami boulevard palms flanking both sides of the central avenue
    for (let z = -168; z <= 122; z += 26) {
      if (Math.abs(z) < 16 || Math.abs(z + 140) < 16) continue;
      palmCoords.push([-16.2, z, 0.95 + ((Math.abs(z) * 7) % 10) * 0.03]);
      palmCoords.push([16.2, z + 6, 0.92 + ((Math.abs(z) * 11) % 10) * 0.03]);
    }
    // Coastal beachfront palms
    for (let i = 0; i < (isSoftwareGl ? 8 : 14); i++) {
      palmCoords.push([366 + (i % 2) * 14, -40 + i * 32, 1.05 + (i % 3) * 0.08]);
    }

    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 8.2, 7));
    const frondCount = isSoftwareGl ? 7 : 9;

    palmCoords.forEach(([x, z, sc], idx) => {
      const palm = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 4.1 * sc;
      trunk.scale.setScalar(sc);
      trunk.rotation.z = ((idx % 2 === 0 ? 1 : -1) * 0.08);
      trunk.castShadow = true;
      palm.add(trunk);

      const crown = new THREE.Group();
      crown.position.set(trunk.rotation.z * -4.2 * sc, 8.0 * sc, 0);
      for (let f = 0; f < frondCount; f++) {
        const frond = new THREE.Mesh(frondGeo, frondMat);
        frond.rotation.y = (f / frondCount) * Math.PI * 2 + idx * 0.4;
        frond.rotation.x = 0.72 + (f % 2) * 0.28;
        frond.scale.setScalar(sc * 0.92);
        frond.castShadow = true;
        crown.add(frond);
      }
      palm.add(crown);
      palm.position.set(x, 0, z);
      this.group.add(palm);
    });
  }

  public isInPuddle(x: number, z: number): boolean {
    for (let i = 0; i < this.puddleAreas.length; i++) {
      const p = this.puddleAreas[i];
      const dx = (x - p.x) / p.rx;
      const dz = (z - p.z) / p.rz;
      if (dx * dx + dz * dz <= 1.15) return true;
    }
    return false;
  }

  public getSurfaceAt(x: number, z: number, isRaining: boolean): SurfaceType {
    if (this.isInPuddle(x, z)) return 'wet';
    for (let i = 0; i < this.roadRects.length; i++) {
      const r = this.roadRects[i];
      if (Math.abs(x - r.x) <= r.w / 2 && Math.abs(z - r.z) <= r.l / 2) {
        return isRaining ? 'wet' : r.surface;
      }
    }
    if (x > 420 || z > 465) return 'sand';
    if (Math.abs(x) < 260 && Math.abs(z) < 240) return 'concrete';
    return 'grass';
  }

  public getDistrictAt(x: number, z: number): string {
    let best = DISTRICTS[0];
    let bestDist = Infinity;
    for (const d of DISTRICTS) {
      const dist = Math.hypot(x - d.x, z - d.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best.name;
  }

  public getNearestRechargeStation(x: number, z: number): { name: string; distance: number } | null {
    for (const st of RECHARGE_STATIONS) {
      const dist = Math.hypot(x - st.x, z - st.z);
      if (dist < 10.5) return { name: st.name, distance: dist };
    }
    return null;
  }

  public update(dt: number): void {
    this.oceanUniformTime.value += dt;

    // Cycle traffic signals every 9 seconds
    this.signalTimer += dt;
    if (this.signalTimer > 9) {
      this.signalTimer = 0;
      this.signals.forEach((s) => {
        s.phase = s.phase === 'ns_green' ? 'ew_green' : 'ns_green';
        const nsCol = s.phase === 'ns_green' ? '#10b981' : '#ef4444';
        const ewCol = s.phase === 'ew_green' ? '#10b981' : '#ef4444';
        s.nsLightMats.forEach((m) => m.color.set(nsCol));
        s.ewLightMats.forEach((m) => m.color.set(ewCol));
      });
    }

    // Subtle rotation on recharge rings
    for (let i = 0; i < this.rechargeRings.length; i++) {
      this.rechargeRings[i].rotation.z += dt * 0.65;
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
