import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.45) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    uniform vec2 uCenter;
    varying vec2 vUv;
    void main() {
      if (uStrength < 0.0004) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 dir = vUv - uCenter;
      float dist = length(dir);
      // Keep center road/car sharp while streaking periphery with speed
      float edgeMask = smoothstep(0.14, 0.72, dist);
      vec2 stepUv = dir * uStrength * edgeMask;
      vec4 acc = vec4(0.0);
      float total = 0.0;
      const int SAMPLES = 10;
      for (int i = 0; i < SAMPLES; i++) {
        float t = float(i) / float(SAMPLES - 1);
        float w = 1.0 - t * 0.55;
        acc += texture2D(tDiffuse, clamp(vUv - stepUv * t, 0.0, 1.0)) * w;
        total += w;
      }
      gl_FragColor = acc / total;
    }
  `,
};

import {
  CameraMode,
  GameScreen,
  GameSettings,
  GraphicsQuality,
  MissionDef,
  MissionResult,
  TelemetrySnapshot,
  VehicleCustomization,
  WeatherMode,
} from './types';
import { getVehicleById, MISSIONS } from './catalog';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import { buildVehicle, VehicleRig } from './vehicleBuilder';
import { WorldManager } from './worldManager';
import { WeatherManager } from './weatherManager';
import { VehiclePhysics } from './vehiclePhysics';
import { TrafficManager } from './trafficManager';
import { MissionManager } from './missionManager';
import { CameraController } from './cameraController';
import { AudioManager } from './audioManager';
import { VehicleController } from './vehicleController';

export interface GameCallbacks {
  onTelemetry: (snap: TelemetrySnapshot) => void;
  onMissionResult: (res: MissionResult) => void;
  onPauseRequest: () => void;
  onReady: () => void;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameManager {
  public readonly isSoftwareGl: boolean;
  public controller: VehicleController;
  public audio: AudioManager;

  private container: HTMLElement;
  private callbacks: GameCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private motionBlurPass: ShaderPass | null = null;
  private motionBlurStrength = 0;
  private miamiEnvTex: THREE.Texture | null = null;
  private garageEnvTex: THREE.Texture | null = null;

  // Open-world scene
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private textures!: ProceduralTexturePack;
  private world!: WorldManager;
  private weather!: WeatherManager;
  private physics!: VehiclePhysics;
  private traffic!: TrafficManager;
  private missions!: MissionManager;
  private camCtrl!: CameraController;
  private playerRig: VehicleRig | null = null;

  // Garage showroom scene
  private garageScene!: THREE.Scene;
  private garageCam!: THREE.PerspectiveCamera;
  private garageRig: VehicleRig | null = null;
  private garageTurntable = new THREE.Group();
  private garageYaw = 0.65;
  private garageTargetYaw = 0.65;
  private garageZoom = 6.9;
  private garageTargetZoom = 6.9;
  private garageAutoSpin = true;

  // Pooled impact sparks & drift smoke
  private sparkPool: Particle[] = [];
  private smokePool: Particle[] = [];
  private smokeSpawnTimer = 0;

  // GPU Particles — GLSL puddle spray & rain rooster-tail
  private sprayPoints: THREE.Points | null = null;
  private sprayGeo: THREE.BufferGeometry | null = null;
  private sprayMat: THREE.ShaderMaterial | null = null;
  private sprayCursor = 0;
  private spraySpawnTimer = 0;
  private sprayTime = 0;
  private readonly SPRAY_COUNT = 260;

  // State
  private screen: GameScreen = 'loading';
  private settings: GameSettings;
  private currentVehicleId: string;
  private currentCustomization: VehicleCustomization;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private telemetryTimer = 0;
  private blinkTimer = 0;
  private hitstopTimer = 0;
  private fpsSamples = 60;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Scratch vectors (zero GC in loop)
  private tempVec = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    initialVehicleId: string,
    initialCustomization: VehicleCustomization,
    settings: GameSettings,
    callbacks: GameCallbacks
  ) {
    this.container = container;
    this.currentVehicleId = initialVehicleId;
    this.currentCustomization = initialCustomization;
    this.settings = { ...settings };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.audio = new AudioManager();
    this.audio.setConfig(settings.audioEnabled, settings.sfxVolume, settings.engineVolume);

    this.controller = new VehicleController(
      () => this.cycleCamera(),
      () => this.callbacks.onPauseRequest()
    );

    void this.init();
  }

  private async init(): Promise<void> {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.getTargetPixelRatio(this.settings.graphics));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphics !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    // WebGL context safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    // Build shared procedural PBR textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Open World Scene + Miami Morning Equirectangular IBL (PMREM)
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.miamiEnvTex = pmrem.fromEquirectangular(this.textures.miamiIblEquirect).texture;
    this.scene.environment = this.miamiEnvTex;
    this.garageEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.25, 1800);
    this.camCtrl = new CameraController(this.camera);
    this.camCtrl.setMode(this.settings.cameraMode);

    // Three-point warm/cool outdoor rig (single tight shadow caster grounding tires)
    this.sunLight = new THREE.DirectionalLight('#ffd9a0', 2.6);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.graphics !== 'low';
    const shadowSize =
      this.settings.graphics === 'high' || this.settings.graphics === 'ultra' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    const sd = 52;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight('#67e8f9', '#1e293b', 0.9);
    this.scene.add(this.hemiLight);

    // Build World, Weather, Traffic, Missions
    this.world = new WorldManager(this.textures, this.isSoftwareGl);
    this.scene.add(this.world.group);

    this.weather = new WeatherManager(this.scene, this.renderer, this.sunLight, this.hemiLight);
    this.weather.registerMaterials(this.world.emissiveMats, this.world.roadMats, this.world.sunbeamMats);
    this.weather.applyImmediate(this.settings.weather);

    const trafficCount = this.isSoftwareGl ? 10 : 18;
    this.traffic = new TrafficManager(trafficCount);
    this.scene.add(this.traffic.group);

    this.missions = new MissionManager();
    this.scene.add(this.missions.group);

    // Build particle pools + GPU GLSL puddle spray points
    this.initParticles();

    // Build Rapier physics engine
    this.physics = new VehiclePhysics();
    await this.physics.initRapier(this.world.colliders, this.world.worldRadius);

    // Build player hero vehicle
    this.setVehicle(this.currentVehicleId, this.currentCustomization);
    this.physics.reset(0, 36, 0, getVehicleById(this.currentVehicleId));
    this.camCtrl.snapToVehicle(new THREE.Vector3(0, 0, 36), 0);

    // Build dedicated Garage Showroom scene (studio RoomEnvironment IBL)
    this.initGarageScene(this.garageEnvTex, width / height);

    // Post-Processing: HDR Bloom + Radial Velocity Motion Blur on hardware GPUs
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.42, 0.38, 0.88);
      this.composer.addPass(this.bloomPass);
      this.motionBlurPass = new ShaderPass(MotionBlurShader);
      this.composer.addPass(this.motionBlurPass);
      this.composer.addPass(new OutputPass());
      this.applyGraphicsQuality(this.settings.graphics);
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.onResize);

    this.lastTime = performance.now();
    this.callbacks.onReady();
    this.loop();
  }

  private initParticles(): void {
    const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.42);
    const sparkMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(sparkGeo, sparkMat);
      m.visible = false;
      this.scene.add(m);
      this.sparkPool.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.35 });
    }

    const smokeGeo = new THREE.SphereGeometry(0.42, 6, 6);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    for (let i = 0; i < 32; i++) {
      const m = new THREE.Mesh(smokeGeo, smokeMat);
      m.visible = false;
      this.scene.add(m);
      this.smokePool.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.7 });
    }

    // GPU Particle system: ballistic puddle spray & rain mist driven entirely in GLSL
    const count = this.SPRAY_COUNT;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const births = new Float32Array(count);
    const lives = new Float32Array(count);
    const sizes = new Float32Array(count);
    births.fill(-100);
    lives.fill(0.5);
    sizes.fill(0.5);

    this.sprayGeo = new THREE.BufferGeometry();
    this.sprayGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.sprayGeo.setAttribute('aVel', new THREE.BufferAttribute(velocities, 3));
    this.sprayGeo.setAttribute('aBirth', new THREE.BufferAttribute(births, 1));
    this.sprayGeo.setAttribute('aLife', new THREE.BufferAttribute(lives, 1));
    this.sprayGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.sprayMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aVel;
        attribute float aBirth;
        attribute float aLife;
        attribute float aSize;
        uniform float uTime;
        varying float vT;
        void main() {
          float age = uTime - aBirth;
          vT = age / max(0.001, aLife);
          if (vT < 0.0 || vT >= 1.0) {
            gl_PointSize = 0.0;
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }
          vec3 pos = position + aVel * age + vec3(0.0, -5.2 * age * age, 0.0);
          pos.y = max(0.06, pos.y);
          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp(aSize * (260.0 / max(1.0, -mvPos.z)) * (0.6 + vT * 1.1), 1.5, 42.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vT;
        void main() {
          if (vT < 0.0 || vT >= 1.0) discard;
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c) * 2.0;
          if (d > 1.0) discard;
          float soft = pow(1.0 - d, 1.8);
          float alpha = soft * smoothstep(0.0, 0.1, vT) * (1.0 - smoothstep(0.32, 1.0, vT)) * 0.62;
          vec3 color = mix(vec3(0.95, 0.99, 1.0), vec3(0.76, 0.91, 0.98), d);
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    this.sprayPoints = new THREE.Points(this.sprayGeo, this.sprayMat);
    this.sprayPoints.frustumCulled = false;
    this.scene.add(this.sprayPoints);
  }

  private emitPuddleSpray(
    x: number,
    z: number,
    yaw: number,
    speedMs: number,
    inPuddle: boolean
  ): void {
    if (!this.sprayGeo) return;
    const posAttr = this.sprayGeo.getAttribute('position') as THREE.BufferAttribute;
    const velAttr = this.sprayGeo.getAttribute('aVel') as THREE.BufferAttribute;
    const birthAttr = this.sprayGeo.getAttribute('aBirth') as THREE.BufferAttribute;
    const lifeAttr = this.sprayGeo.getAttribute('aLife') as THREE.BufferAttribute;
    const sizeAttr = this.sprayGeo.getAttribute('aSize') as THREE.BufferAttribute;

    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const perWheel = inPuddle ? 4 : 2;
    const speedFactor = THREE.MathUtils.clamp(speedMs / 32, 0.35, 1.6);

    for (const side of [-1, 1]) {
      const wx = x - fx * 1.35 + rx * side * 0.92;
      const wz = z - fz * 1.35 + rz * side * 0.92;
      for (let k = 0; k < perWheel; k++) {
        const i = this.sprayCursor;
        this.sprayCursor = (this.sprayCursor + 1) % this.SPRAY_COUNT;

        posAttr.setXYZ(
          i,
          wx + (Math.random() - 0.5) * 0.25,
          0.12 + Math.random() * 0.14,
          wz + (Math.random() - 0.5) * 0.25
        );
        const outSpread = side * (1.2 + Math.random() * 2.4) * speedFactor;
        const backKick = (2.8 + Math.random() * 3.8) * speedFactor;
        const lift = (inPuddle ? 2.4 + Math.random() * 2.8 : 1.1 + Math.random() * 1.3) * speedFactor;
        velAttr.setXYZ(
          i,
          -fx * backKick + rx * outSpread + (Math.random() - 0.5) * 1.0,
          lift,
          -fz * backKick + rz * outSpread + (Math.random() - 0.5) * 1.0
        );
        birthAttr.setX(i, this.sprayTime);
        lifeAttr.setX(i, (inPuddle ? 0.55 : 0.38) + Math.random() * 0.28);
        sizeAttr.setX(i, (inPuddle ? 0.65 : 0.38) + Math.random() * 0.42);
      }
    }

    posAttr.needsUpdate = true;
    velAttr.needsUpdate = true;
    birthAttr.needsUpdate = true;
    lifeAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
  }

  private spawnSparks(x: number, y: number, z: number, count: number): void {
    let spawned = 0;
    for (const p of this.sparkPool) {
      if (p.life <= 0 && spawned < count) {
        p.life = 0.28 + Math.random() * 0.18;
        p.maxLife = p.life;
        p.mesh.position.set(x, y + 0.6, z);
        p.vx = (Math.random() - 0.5) * 14;
        p.vy = 2 + Math.random() * 7;
        p.vz = (Math.random() - 0.5) * 14;
        p.mesh.visible = true;
        spawned++;
      }
    }
  }

  private spawnSmoke(x: number, z: number, yaw: number): void {
    const rx = Math.cos(yaw) * 0.85;
    const rz = -Math.sin(yaw) * 0.85;
    const bx = x + Math.sin(yaw) * 1.3;
    const bz = z + Math.cos(yaw) * 1.3;
    [-1, 1].forEach((side) => {
      for (const p of this.smokePool) {
        if (p.life <= 0) {
          p.life = 0.65;
          p.maxLife = 0.65;
          p.mesh.position.set(bx + rx * side, 0.28, bz + rz * side);
          p.mesh.scale.setScalar(0.55);
          p.vx = (Math.random() - 0.5) * 1.5;
          p.vy = 1.1 + Math.random() * 0.8;
          p.vz = (Math.random() - 0.5) * 1.5;
          p.mesh.visible = true;
          break;
        }
      }
    });
  }

  private initGarageScene(envTex: THREE.Texture, aspect: number): void {
    this.garageScene = new THREE.Scene();
    this.garageScene.background = new THREE.Color('#070b14');
    this.garageScene.fog = new THREE.FogExp2('#070b14', 0.025);
    this.garageScene.environment = envTex;

    this.garageCam = new THREE.PerspectiveCamera(42, aspect, 0.2, 120);
    this.garageCam.position.set(4.5, 2.2, 5.8);

    // Showroom studio floor
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.garageFloorMap,
      roughness: 0.22,
      metalness: 0.72,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.garageScene.add(floor);

    // Elevated turntable ring
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(3.55, 3.85, 0.16, 48),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.82, roughness: 0.24 })
    );
    base.position.y = 0.08;
    this.garageTurntable.add(base);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.55, 0.045, 10, 64),
      new THREE.MeshBasicMaterial({ color: '#06b6d4' })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.17;
    this.garageTurntable.add(ring);

    // Architectural overhead light arch
    const overhead = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.08, 8, 64),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe' })
    );
    overhead.rotation.x = Math.PI / 2;
    overhead.position.y = 4.6;
    this.garageScene.add(overhead);

    // Curved showroom backdrop walls
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 16, 10, 32, 1, true, Math.PI * 0.1, Math.PI * 1.8),
      new THREE.MeshStandardMaterial({ color: '#0c1322', roughness: 0.78, metalness: 0.3, side: THREE.BackSide })
    );
    wall.position.y = 5;
    this.garageScene.add(wall);

    // Studio Lighting (Key, Rim, Fill) + RectAreaLight on GPUs
    const gKey = new THREE.DirectionalLight('#fff4e6', 2.2);
    gKey.position.set(6, 9, 6);
    gKey.castShadow = !this.isSoftwareGl;
    const gRim = new THREE.DirectionalLight('#38bdf8', 1.5);
    gRim.position.set(-7, 5, -6);
    const gHemi = new THREE.HemisphereLight('#bae6fd', '#0f172a', 0.85);
    this.garageScene.add(gKey, gRim, gHemi);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight('#e0f2fe', 4.5, 6, 2.5);
      softbox.position.set(0, 4.4, 1.5);
      softbox.lookAt(0, 0.6, 0);
      this.garageScene.add(softbox);
    }

    this.garageScene.add(this.garageTurntable);
    this.rebuildGarageCar();
  }

  private rebuildGarageCar(): void {
    if (this.garageRig) {
      this.garageTurntable.remove(this.garageRig.root);
      this.garageRig.dispose();
      this.garageRig = null;
    }
    const spec = getVehicleById(this.currentVehicleId);
    const rig = buildVehicle(spec, this.currentCustomization, this.textures, this.isSoftwareGl);
    rig.root.position.y = 0.16;
    rig.setLights(true, false, false, false, false, false);
    this.garageRig = rig;
    this.garageTurntable.add(rig.root);
  }

  private getTargetPixelRatio(q: GraphicsQuality): number {
    if (this.isSoftwareGl) return 1;
    const dpr = window.devicePixelRatio || 1;
    if (q === 'low') return 0.75;
    if (q === 'medium') return Math.min(dpr, 1.0);
    if (q === 'high') return Math.min(dpr, 1.5);
    return Math.min(dpr, 2.0);
  }

  public applyGraphicsQuality(q: GraphicsQuality): void {
    this.settings.graphics = q;
    this.renderer.setPixelRatio(this.getTargetPixelRatio(q));
    const shadowsOn = !this.isSoftwareGl && q !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;
    const desiredShadowSize = q === 'high' || q === 'ultra' ? 2048 : 1024;
    if (this.sunLight.shadow.mapSize.x !== desiredShadowSize) {
      this.sunLight.shadow.mapSize.set(desiredShadowSize, desiredShadowSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = q === 'high' || q === 'ultra';
      this.bloomPass.strength = q === 'ultra' ? 0.56 : 0.42;
      this.bloomPass.radius = 0.38;
      this.bloomPass.threshold = 0.88;
    }
    if (this.motionBlurPass) {
      this.motionBlurPass.enabled = !this.isSoftwareGl && q !== 'low' && this.settings.motionBlurEnabled;
    }
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'garage') {
      this.rebuildGarageCar();
    }
    if (screen !== 'playing') {
      this.audio.updateDriving(false, 0, 0, 0, 0, false, 0);
      this.controller.resetTouch();
    }
  }

  public setVehicle(vehicleId: string, customization: VehicleCustomization): void {
    this.currentVehicleId = vehicleId;
    this.currentCustomization = { ...customization, upgrades: { ...customization.upgrades } };
    const spec = getVehicleById(vehicleId);
    this.audio.setElectric(spec.isElectric);

    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.playerRig.dispose();
    }
    this.playerRig = buildVehicle(spec, this.currentCustomization, this.textures, this.isSoftwareGl);
    this.playerRig.root.position.set(this.physics.state.x, 0, this.physics.state.z);
    this.playerRig.root.rotation.y = this.physics.state.yaw;
    this.scene.add(this.playerRig.root);

    if (this.screen === 'garage') {
      this.rebuildGarageCar();
    }
  }

  public updateCustomization(customization: VehicleCustomization): void {
    this.currentCustomization = { ...customization, upgrades: { ...customization.upgrades } };
    this.playerRig?.applyCustomization(this.currentCustomization);
    this.garageRig?.applyCustomization(this.currentCustomization);
  }

  public startMission(mission: MissionDef): void {
    const spec = getVehicleById(this.currentVehicleId);
    this.missions.start(mission);
    this.physics.reset(mission.spawn.x, mission.spawn.z, mission.spawn.yaw, spec);
    this.camCtrl.snapToVehicle(new THREE.Vector3(mission.spawn.x, 0, mission.spawn.z), mission.spawn.yaw);
    this.setWeather(mission.weather);
    this.showBanner(mission.mode === 'free_roam' ? 'Free Roam' : mission.title, 2.6);
    this.setScreen('playing');
  }

  public teleportTo(x: number, z: number, yaw = 0, label?: string): void {
    const spec = getVehicleById(this.currentVehicleId);
    this.physics.reset(x, z, yaw, spec);
    this.camCtrl.snapToVehicle(new THREE.Vector3(x, 0, z), yaw);
    if (label) this.showBanner(label, 2.2);
  }

  public setWeather(mode: WeatherMode): void {
    this.settings.weather = mode;
    const autoLights = this.weather.setMode(mode);
    if (autoLights) this.controller.headlightsOn = true;
  }

  public setCameraMode(mode: CameraMode): void {
    this.settings.cameraMode = mode;
    this.camCtrl.setMode(mode);
  }

  public cycleCamera(): CameraMode {
    const mode = this.camCtrl.cycleMode();
    this.settings.cameraMode = mode;
    this.audio.playUiClick();
    return mode;
  }

  public toggleHeadlights(): void {
    this.controller.headlightsOn = !this.controller.headlightsOn;
    this.audio.playUiClick();
  }

  public repairVehicle(): void {
    this.physics.repairFull();
    this.audio.playCheckpoint();
    this.showBanner('Vehicle Repaired & Charged', 2.0);
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.setConfig(next.audioEnabled, next.sfxVolume, next.engineVolume);
    this.applyGraphicsQuality(next.graphics);
    if (next.weather !== this.weather.currentMode) {
      this.setWeather(next.weather);
    }
    this.camCtrl.setMode(next.cameraMode);
  }

  public orbitGarage(deltaX: number, deltaZoom = 0): void {
    this.garageAutoSpin = false;
    this.garageTargetYaw -= deltaX * 0.008;
    this.garageTargetZoom = THREE.MathUtils.clamp(this.garageTargetZoom + deltaZoom * 0.005, 4.6, 10.5);
  }

  public showBanner(text: string, duration = 2.2): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.garageCam.aspect = width / height;
    this.garageCam.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.fpsSamples += (1 / Math.max(0.008, rawDt) - this.fpsSamples) * 0.08;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    if (this.screen === 'garage') {
      this.updateAndRenderGarage(dt);
    } else {
      this.updateAndRenderWorld(dt);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private updateAndRenderGarage(dt: number): void {
    if (this.garageAutoSpin) {
      this.garageTargetYaw += dt * 0.25;
    }
    const k = 1 - Math.exp(-dt * 8);
    this.garageYaw += (this.garageTargetYaw - this.garageYaw) * k;
    this.garageZoom += (this.garageTargetZoom - this.garageZoom) * k;
    this.garageTurntable.rotation.y = this.garageYaw;
    this.garageCam.position.set(0, 1.95, this.garageZoom);
    this.garageCam.lookAt(0, 0.92, 0);
    this.renderer.render(this.garageScene, this.garageCam);
  }

  private updateAndRenderWorld(dt: number): void {
    this.blinkTimer += dt;
    const blinkOn = Math.floor(this.blinkTimer * 2.2) % 2 === 0;
    const s = this.physics.state;
    const spec = getVehicleById(this.currentVehicleId);
    const surface = this.world.getSurfaceAt(s.x, s.z, this.weather.rainIntensity > 0.3);

    let activeInput = { throttle: 0, brake: 0, reverse: 0, steer: 0, handbrake: false, nitro: false };

    if (this.screen === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        activeInput = this.controller.sample();
        const stepRes = this.physics.step(dt, activeInput, spec, this.currentCustomization, surface);

        if (stepRes.gearChanged) {
          this.audio.playGearShift();
        }
        if (stepRes.impactIntensity > 0.14) {
          this.audio.playCollision(stepRes.impactIntensity);
          this.camCtrl.addShake(stepRes.impactIntensity * 1.1);
          this.spawnSparks(s.x, s.y, s.z, 6 + Math.round(stepRes.impactIntensity * 8));
          if (stepRes.impactIntensity > 0.55) {
            this.hitstopTimer = 0.04; // brief AAA impact hitstop
          }
        }

        // Traffic update & collision
        const tHit = this.traffic.update(dt, s.x, s.z, this.world.signals, this.controller.headlightsOn);
        if (tHit.hit) {
          const hit = this.physics.applyTrafficImpulse(tHit.nx, tHit.nz, tHit.push, tHit.speedDiff);
          if (hit > 0.1) {
            this.audio.playCollision(hit);
            this.camCtrl.addShake(hit * 0.85);
            this.spawnSparks(s.x, 0.5, s.z, 6);
          }
        }

        // Drift tire smoke pool
        if (s.drifting && !this.isSoftwareGl) {
          this.smokeSpawnTimer += dt;
          if (this.smokeSpawnTimer > 0.05) {
            this.smokeSpawnTimer = 0;
            this.spawnSmoke(s.x, s.z, s.yaw);
          }
        }

        // GPU particle puddle spray & rain mist
        const inPuddle = this.world.isInPuddle(s.x, s.z);
        if (s.speedKmh > 18 && (inPuddle || this.weather.rainIntensity > 0.2)) {
          this.spraySpawnTimer += dt;
          const interval = inPuddle ? 0.025 : 0.055;
          if (this.spraySpawnTimer >= interval) {
            this.spraySpawnTimer = 0;
            this.emitPuddleSpray(s.x, s.z, s.yaw, s.speedKmh / 3.6, inPuddle);
          }
        }

        // Update mission tracker
        const mStatus = this.missions.update(
          dt,
          s.x,
          s.z,
          s.yaw,
          s.speedKmh,
          s.driftScore + s.activeDrift,
          s.condition,
          () => {
            this.audio.playCheckpoint();
            this.showBanner('Checkpoint Cleared', 1.1);
          }
        );

        if (mStatus.result) {
          if (mStatus.result.success) this.audio.playVictory();
          this.callbacks.onMissionResult(mStatus.result);
        }

        // Driving audio
        const speedNorm = Math.min(1, s.speedKmh / spec.stats.maxSpeedKmh);
        const driftAmt = s.drifting ? Math.min(1, Math.abs(s.slipAngle) * 1.9) : 0;
        this.audio.updateDriving(
          true,
          s.rpm,
          activeInput.throttle,
          speedNorm,
          driftAmt,
          s.nitroActive,
          this.weather.rainIntensity
        );

        // Throttled telemetry snapshot for React HUD (~20 Hz)
        this.telemetryTimer += dt;
        if (this.telemetryTimer >= 0.05) {
          this.telemetryTimer = 0;
          const activeM = this.missions.activeMission;
          const nearRepair = this.world.getNearestRechargeStation(s.x, s.z) !== null;
          this.callbacks.onTelemetry({
            speedKmh: Math.round(s.speedKmh),
            rpm: Math.min(1, Math.max(0, s.rpm)),
            gear: s.gear,
            nitro: Math.round(s.nitro),
            nitroActive: s.nitroActive,
            condition: Math.round(s.condition),
            driftScore: Math.round(s.driftScore),
            activeDrift: Math.round(s.activeDrift),
            drifting: s.drifting,
            headlightsOn: this.controller.headlightsOn,
            leftIndicator: this.controller.leftIndicator,
            rightIndicator: this.controller.rightIndicator,
            surface,
            districtName: this.world.getDistrictAt(s.x, s.z),
            playerX: s.x,
            playerZ: s.z,
            playerYaw: s.yaw,
            cameraMode: this.camCtrl.mode,
            weather: this.weather.currentMode,
            fps: Math.round(this.fpsSamples),
            trafficDots: this.traffic.dots,
            rivalDots: this.missions.rivalDots,
            mission:
              activeM && activeM.mode !== 'free_roam'
                ? {
                    id: activeM.id,
                    title: activeM.title,
                    mode: activeM.mode,
                    timer: this.missions.timer,
                    timeLimit: activeM.timeLimit,
                    progress:
                      activeM.mode === 'drift'
                        ? Math.round(s.driftScore + s.activeDrift)
                        : this.missions.wpIndex,
                    total: activeM.mode === 'drift' ? activeM.targetScore ?? 6000 : activeM.waypoints.length,
                    targetScore: activeM.targetScore,
                    nextTarget: mStatus.nextTarget,
                    distanceToTarget: mStatus.distanceToTarget,
                    bearingAngle: mStatus.bearingAngle,
                    position: mStatus.position,
                    totalRacers: mStatus.totalRacers,
                  }
                : null,
            bannerText: this.bannerText,
            repairNearby: nearRepair,
          });
        }
      }
    } else if (this.screen === 'menu' || this.screen === 'missions' || this.screen === 'map' || this.screen === 'settings') {
      // Gentle living traffic behind the menu screen
      this.traffic.update(dt * 0.65, 9999, 9999, this.world.signals, this.controller.headlightsOn);
    }

    // Sync player 3D rig
    if (this.playerRig) {
      this.playerRig.root.position.set(s.x, s.y, s.z);
      this.playerRig.root.rotation.y = s.yaw;
      this.playerRig.bodyGroup.rotation.x = s.bodyPitch;
      this.playerRig.bodyGroup.rotation.z = s.bodyRoll;
      this.playerRig.bodyGroup.position.y = s.suspensionBounce;
      this.playerRig.steeringWheel.rotation.z = -s.steerAngle * 2.1;

      for (const w of this.playerRig.wheels) {
        w.spin.rotation.x = s.wheelSpin;
        if (w.isFront) {
          w.pivot.rotation.y = -s.steerAngle;
        }
        w.pivot.position.y = w.baseY - s.suspensionBounce * 0.35;
      }

      this.playerRig.setLights(
        this.controller.headlightsOn,
        s.braking,
        s.reversing,
        this.controller.leftIndicator,
        this.controller.rightIndicator,
        blinkOn
      );
      this.playerRig.setNitroVisual(s.nitroActive, Math.min(1, s.nitro / 40));
    }

    // Update particles
    for (const p of this.sparkPool) {
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
        } else {
          p.vy -= 22 * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.rotation.x += dt * 12;
        }
      }
    }
    for (const p of this.smokePool) {
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
        } else {
          const frac = 1 - p.life / p.maxLife;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.scale.setScalar(0.55 + frac * 1.9);
        }
      }
    }

    // Advance GLSL GPU puddle spray clock
    this.sprayTime += dt;
    if (this.sprayMat) {
      this.sprayMat.uniforms.uTime.value = this.sprayTime;
    }

    this.world.update(dt);
    this.weather.update(dt, s.x, s.z);

    this.tempVec.set(s.x, s.y, s.z);
    if (this.screen === 'playing' || this.screen === 'paused' || this.screen === 'victory' || this.screen === 'gameover') {
      if (this.playerRig) {
        this.camCtrl.updateDriving(
          dt,
          this.tempVec,
          s.yaw,
          s.speedKmh,
          s.slipAngle,
          s.nitroActive,
          this.playerRig.cockpitOffset,
          this.playerRig.hoodOffset,
          s.bodyRoll,
          s.bodyPitch
        );
      }
    } else {
      this.camCtrl.updateMenuShowcase(dt, this.tempVec, s.yaw);
    }

    // Update speed & nitro radial motion blur strength
    const blurActive =
      this.screen === 'playing' &&
      this.settings.motionBlurEnabled &&
      this.settings.graphics !== 'low' &&
      !this.isSoftwareGl;
    const targetBlur = blurActive
      ? Math.min(
          0.022,
          Math.max(0, (s.speedKmh - 65) / 240) * 0.015 + (s.nitroActive ? 0.01 : 0)
        )
      : 0;
    this.motionBlurStrength += (targetBlur - this.motionBlurStrength) * (1 - Math.exp(-dt * 8));
    if (this.motionBlurPass) {
      this.motionBlurPass.uniforms.uStrength.value = this.motionBlurStrength;
    }

    if (
      this.composer &&
      !this.isSoftwareGl &&
      (this.bloomPass?.enabled || this.motionBlurPass?.enabled)
    ) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public startDefaultFreeRoam(): void {
    this.startMission(MISSIONS[0]);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    this.controller.dispose();
    this.audio.dispose();
    this.physics?.dispose();
    this.world?.dispose();
    this.weather?.dispose();
    this.traffic?.dispose();
    this.missions?.dispose();
    this.playerRig?.dispose();
    this.garageRig?.dispose();
    this.textures?.dispose();
    this.sprayGeo?.dispose();
    this.sprayMat?.dispose();
    this.miamiEnvTex?.dispose();
    this.garageEnvTex?.dispose();
    if (this.sparkPool.length > 0) {
      this.sparkPool[0].mesh.geometry.dispose();
      (this.sparkPool[0].mesh.material as THREE.Material).dispose();
    }
    if (this.smokePool.length > 0) {
      this.smokePool[0].mesh.geometry.dispose();
      (this.smokePool[0].mesh.material as THREE.Material).dispose();
    }
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
