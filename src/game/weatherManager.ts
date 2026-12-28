import * as THREE from 'three';
import { WeatherMode } from './types';

interface WeatherPreset {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  exposure: number;
  buildingEmissive: number;
  wetRoadRoughness: number;
  rain: number;
  autoHeadlights: boolean;
  sunbeamColor: string;
  sunbeamOpacity: number;
}

const PRESETS: Record<WeatherMode, WeatherPreset> = {
  morning: {
    skyTop: '#0284c7',
    skyMid: '#38bdf8',
    skyBottom: '#fed7aa',
    fogColor: '#d9c6b8',
    fogDensity: 0.0011,
    sunColor: '#ffd9a0',
    sunIntensity: 2.6,
    sunPos: [155, 68, 72],
    hemiSky: '#67e8f9',
    hemiGround: '#1e3a5f',
    hemiIntensity: 1.08,
    exposure: 1.06,
    buildingEmissive: 0.55,
    wetRoadRoughness: 0.24, // glistening post-rain asphalt ("rained an hour ago")
    rain: 0,
    autoHeadlights: false,
    sunbeamColor: '#fde68a',
    sunbeamOpacity: 0.2,
  },
  afternoon: {
    skyTop: '#0369a1',
    skyMid: '#38bdf8',
    skyBottom: '#e0f2fe',
    fogColor: '#94a3b8',
    fogDensity: 0.0012,
    sunColor: '#fff7ed',
    sunIntensity: 2.35,
    sunPos: [80, 190, 120],
    hemiSky: '#bae6fd',
    hemiGround: '#1e293b',
    hemiIntensity: 1.1,
    exposure: 1.08,
    buildingEmissive: 0.28,
    wetRoadRoughness: 0.72,
    rain: 0,
    autoHeadlights: false,
    sunbeamColor: '#fef9c3',
    sunbeamOpacity: 0.08,
  },
  sunset: {
    skyTop: '#1e1b4b',
    skyMid: '#7e22ce',
    skyBottom: '#fb923c',
    fogColor: '#3b243f',
    fogDensity: 0.0017,
    sunColor: '#ff9e58',
    sunIntensity: 2.2,
    sunPos: [-190, 52, -110],
    hemiSky: '#c084fc',
    hemiGround: '#1e1b2e',
    hemiIntensity: 0.9,
    exposure: 1.1,
    buildingEmissive: 1.45,
    wetRoadRoughness: 0.36,
    rain: 0,
    autoHeadlights: true,
    sunbeamColor: '#fdba74',
    sunbeamOpacity: 0.16,
  },
  night: {
    skyTop: '#020617',
    skyMid: '#0b1530',
    skyBottom: '#0e2845',
    fogColor: '#071124',
    fogDensity: 0.0018,
    sunColor: '#60a5fa',
    sunIntensity: 0.85,
    sunPos: [-90, 140, 100],
    hemiSky: '#1e3a8a',
    hemiGround: '#090d16',
    hemiIntensity: 0.65,
    exposure: 1.16,
    buildingEmissive: 2.0,
    wetRoadRoughness: 0.34,
    rain: 0,
    autoHeadlights: true,
    sunbeamColor: '#38bdf8',
    sunbeamOpacity: 0.05,
  },
  rain: {
    skyTop: '#09111f',
    skyMid: '#1a273b',
    skyBottom: '#2b3d54',
    fogColor: '#162233',
    fogDensity: 0.0028,
    sunColor: '#93c5fd',
    sunIntensity: 0.95,
    sunPos: [60, 120, 80],
    hemiSky: '#3b5270',
    hemiGround: '#0f172a',
    hemiIntensity: 0.82,
    exposure: 1.12,
    buildingEmissive: 1.9,
    wetRoadRoughness: 0.1,
    rain: 1.0,
    autoHeadlights: true,
    sunbeamColor: '#7dd3fc',
    sunbeamOpacity: 0.09,
  },
  fog: {
    skyTop: '#334155',
    skyMid: '#64748b',
    skyBottom: '#94a3b8',
    fogColor: '#566579',
    fogDensity: 0.0052,
    sunColor: '#e2e8f0',
    sunIntensity: 1.1,
    sunPos: [100, 90, 60],
    hemiSky: '#94a3b8',
    hemiGround: '#1e293b',
    hemiIntensity: 0.9,
    exposure: 1.0,
    buildingEmissive: 0.95,
    wetRoadRoughness: 0.38,
    rain: 0,
    autoHeadlights: true,
    sunbeamColor: '#cbd5e1',
    sunbeamOpacity: 0.12,
  },
  cloudy: {
    skyTop: '#1e293b',
    skyMid: '#475569',
    skyBottom: '#94a3b8',
    fogColor: '#4c5d73',
    fogDensity: 0.0021,
    sunColor: '#cbd5e1',
    sunIntensity: 1.35,
    sunPos: [110, 150, 90],
    hemiSky: '#94a3b8',
    hemiGround: '#1e293b',
    hemiIntensity: 1.0,
    exposure: 1.02,
    buildingEmissive: 0.72,
    wetRoadRoughness: 0.45,
    rain: 0,
    autoHeadlights: false,
    sunbeamColor: '#e2e8f0',
    sunbeamOpacity: 0.06,
  },
};

export class WeatherManager {
  public skyMesh: THREE.Mesh;
  public rainLines: THREE.LineSegments;
  public currentMode: WeatherMode = 'sunset';
  public rainIntensity = 0;

  private skyUniforms: {
    topColor: { value: THREE.Color };
    midColor: { value: THREE.Color };
    bottomColor: { value: THREE.Color };
  };
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private rainPositions: Float32Array;
  private readonly rainCount = 700;
  private emissiveMats: THREE.MeshStandardMaterial[] = [];
  private roadMats: THREE.MeshStandardMaterial[] = [];
  private sunbeamMats: THREE.MeshBasicMaterial[] = [];
  private targetPreset: WeatherPreset = PRESETS.morning;
  private tempColor = new THREE.Color();

  constructor(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight
  ) {
    this.scene = scene;
    this.renderer = renderer;
    this.sunLight = sunLight;
    this.hemiLight = hemiLight;

    // Sky gradient dome shader
    this.skyUniforms = {
      topColor: { value: new THREE.Color(PRESETS.sunset.skyTop) },
      midColor: { value: new THREE.Color(PRESETS.sunset.skyMid) },
      bottomColor: { value: new THREE.Color(PRESETS.sunset.skyBottom) },
    };

    const skyGeo = new THREE.SphereGeometry(1250, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = h < 0.25
            ? mix(bottomColor, midColor, h / 0.25)
            : mix(midColor, topColor, (h - 0.25) / 0.75);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(this.skyMesh);

    // Rain particle streaks centered around player camera
    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 45;
      const rz = (Math.random() - 0.5) * 90;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.15;
      this.rainPositions[idx + 4] = ry - 2.1;
      this.rainPositions[idx + 5] = rz + 0.1;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    scene.add(this.rainLines);

    this.applyImmediate('sunset');
  }

  public registerMaterials(
    emissiveMats: THREE.MeshStandardMaterial[],
    roadMats: THREE.MeshStandardMaterial[],
    sunbeamMats: THREE.MeshBasicMaterial[] = []
  ): void {
    this.emissiveMats = emissiveMats;
    this.roadMats = roadMats;
    this.sunbeamMats = sunbeamMats;
    this.applyMaterialWeather(PRESETS[this.currentMode]);
  }

  public setMode(mode: WeatherMode): boolean {
    this.currentMode = mode;
    this.targetPreset = PRESETS[mode];
    return this.targetPreset.autoHeadlights;
  }

  public applyImmediate(mode: WeatherMode): void {
    this.currentMode = mode;
    const p = PRESETS[mode];
    this.targetPreset = p;

    this.skyUniforms.topColor.value.set(p.skyTop);
    this.skyUniforms.midColor.value.set(p.skyMid);
    this.skyUniforms.bottomColor.value.set(p.skyBottom);

    this.scene.background = new THREE.Color(p.fogColor);
    if (!this.scene.fog) {
      this.scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
    } else {
      const f = this.scene.fog as THREE.FogExp2;
      f.color.set(p.fogColor);
      f.density = p.fogDensity;
    }

    this.sunLight.color.set(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);

    this.hemiLight.color.set(p.hemiSky);
    this.hemiLight.groundColor.set(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;

    this.renderer.toneMappingExposure = p.exposure;
    this.rainIntensity = p.rain;
    this.rainLines.visible = p.rain > 0.05;
    this.applyMaterialWeather(p);
  }

  private applyMaterialWeather(p: WeatherPreset): void {
    for (const m of this.emissiveMats) {
      m.emissiveIntensity = p.buildingEmissive;
    }
    for (const m of this.roadMats) {
      m.roughness = p.wetRoadRoughness;
      m.metalness = p.rain > 0 ? 0.38 : 0.16;
    }
    for (const sb of this.sunbeamMats) {
      sb.color.set(p.sunbeamColor);
      sb.opacity = p.sunbeamOpacity;
    }
  }

  public update(dt: number, focusX: number, focusZ: number): void {
    const p = this.targetPreset;
    const k = 1 - Math.exp(-dt * 2.2);

    this.skyUniforms.topColor.value.lerp(this.tempColor.set(p.skyTop), k);
    this.skyUniforms.midColor.value.lerp(this.tempColor.set(p.skyMid), k);
    this.skyUniforms.bottomColor.value.lerp(this.tempColor.set(p.skyBottom), k);

    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.lerp(this.tempColor.set(p.fogColor), k);
      fog.density += (p.fogDensity - fog.density) * k;
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(fog.color);
      }
    }

    this.sunLight.color.lerp(this.tempColor.set(p.sunColor), k);
    this.sunLight.intensity += (p.sunIntensity - this.sunLight.intensity) * k;
    this.sunLight.position.x = focusX + p.sunPos[0];
    this.sunLight.position.y = p.sunPos[1];
    this.sunLight.position.z = focusZ + p.sunPos[2];
    this.sunLight.target.position.set(focusX, 0, focusZ);
    this.sunLight.target.updateMatrixWorld();

    this.hemiLight.color.lerp(this.tempColor.set(p.hemiSky), k);
    this.hemiLight.groundColor.lerp(this.tempColor.set(p.hemiGround), k);
    this.hemiLight.intensity += (p.hemiIntensity - this.hemiLight.intensity) * k;

    this.renderer.toneMappingExposure += (p.exposure - this.renderer.toneMappingExposure) * k;
    this.rainIntensity += (p.rain - this.rainIntensity) * k;

    for (const m of this.emissiveMats) {
      m.emissiveIntensity += (p.buildingEmissive - m.emissiveIntensity) * k;
    }
    for (const m of this.roadMats) {
      m.roughness += (p.wetRoadRoughness - m.roughness) * k;
    }
    const sbTargetCol = this.tempColor.set(p.sunbeamColor);
    for (const sb of this.sunbeamMats) {
      sb.color.lerp(sbTargetCol, k);
      sb.opacity += (p.sunbeamOpacity - sb.opacity) * k;
    }

    this.skyMesh.position.set(focusX, 0, focusZ);

    // Rain streak animation
    this.rainLines.visible = this.rainIntensity > 0.05;
    if (this.rainLines.visible) {
      this.rainLines.position.set(focusX, 0, focusZ);
      const pos = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const fall = 52 * dt;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        let y = this.rainPositions[idx + 1] - fall;
        if (y < 0) y += 45;
        this.rainPositions[idx + 1] = y;
        this.rainPositions[idx + 4] = y - 2.2;
      }
      pos.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.skyMesh.geometry.dispose();
    (this.skyMesh.material as THREE.Material).dispose();
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
  }
}
