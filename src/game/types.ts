export type GameScreen =
  | 'loading'
  | 'menu'
  | 'playing'
  | 'garage'
  | 'map'
  | 'missions'
  | 'settings'
  | 'paused'
  | 'victory'
  | 'gameover';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type WeatherMode =
  | 'morning'
  | 'afternoon'
  | 'sunset'
  | 'night'
  | 'rain'
  | 'fog'
  | 'cloudy';

export type CameraMode = 'chase' | 'cockpit' | 'hood' | 'cinematic';

export type SteeringMode = 'buttons' | 'wheel' | 'joystick';

export type SurfaceType =
  | 'asphalt'
  | 'highway'
  | 'circuit'
  | 'sand'
  | 'grass'
  | 'gravel'
  | 'concrete'
  | 'wet';

export type VehicleCategory =
  | 'Hypercar'
  | 'Electric Supercar'
  | 'Luxury Sports'
  | 'Cyber SUV'
  | 'Muscle Car'
  | 'Off-Road SUV'
  | 'Concept Racer'
  | 'Electric Sedan';

export type SpoilerStyle = 'none' | 'lip' | 'gt' | 'aero';
export type BodyKitStyle = 'stock' | 'street' | 'track' | 'widebody';
export type WheelStyle = 'turbine' | 'fiveSpoke' | 'mesh' | 'aeroDisc';

export interface VehicleCustomization {
  paintColor: string;
  paintFinish: 'metallic' | 'gloss' | 'matte';
  wheelStyle: WheelStyle;
  wheelColor: string;
  spoiler: SpoilerStyle;
  bodyKit: BodyKitStyle;
  neonColor: string;
  neonEnabled: boolean;
  windowTint: number; // 0 (clear) to 0.92 (limo)
  upgrades: {
    engine: number; // 0 - 3
    brakes: number; // 0 - 3
    handling: number; // 0 - 3
    nitro: number; // 0 - 3
  };
}

export interface VehicleSpec {
  id: string;
  name: string;
  brand: string;
  category: VehicleCategory;
  price: number;
  isElectric: boolean;
  defaultColor: string;
  defaultNeon: string;
  dimensions: {
    length: number;
    width: number;
    bodyHeight: number;
    cabinHeight: number;
    cabinLength: number;
    cabinOffsetZ: number;
    clearance: number;
    wheelRadius: number;
    wheelWidth: number;
    wheelBase: number;
    trackWidth: number;
    noseSlope: number;
    hoodLength: number;
  };
  stats: {
    maxSpeedKmh: number;
    acceleration: number; // m/s^2 equivalent
    braking: number;
    handling: number; // 0..1
    grip: number; // lateral friction multiplier
    driftFactor: number; // 0..1 tail happiness
    nitroPower: number; // multiplier bonus
    mass: number;
    suspensionStiffness: number;
  };
  defaultSpoiler: SpoilerStyle;
  defaultWheel: WheelStyle;
  defaultKit: BodyKitStyle;
}

export type MissionMode =
  | 'free_roam'
  | 'street_race'
  | 'drift'
  | 'time_trial'
  | 'checkpoints'
  | 'highway'
  | 'delivery';

export interface MissionDef {
  id: string;
  title: string;
  mode: MissionMode;
  district: string;
  description: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Pro';
  reward: number;
  timeLimit: number; // 0 = unlimited
  targetScore?: number;
  spawn: { x: number; z: number; yaw: number };
  waypoints: Array<{ x: number; z: number; radius?: number }>;
  weather: WeatherMode;
  maxDamageAllowed?: number; // for delivery
}

export interface DistrictDef {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  color: string;
  description: string;
  spawn: { x: number; z: number; yaw: number };
}

export interface GameSettings {
  graphics: GraphicsQuality;
  weather: WeatherMode;
  audioEnabled: boolean;
  sfxVolume: number; // 0..1
  engineVolume: number; // 0..1
  steeringMode: SteeringMode;
  touchControlsVisible: boolean;
  autoShowTouch: boolean;
  units: 'kmh' | 'mph';
  cameraMode: CameraMode;
  motionBlurEnabled: boolean;
}

export interface SaveData {
  credits: number;
  unlockedVehicles: string[];
  selectedVehicleId: string;
  customizations: Record<string, VehicleCustomization>;
  completedMissions: string[];
  bestRecords: Record<string, number>;
  totalDriftPoints: number;
  topSpeedKmh: number;
  settings: GameSettings;
}

export interface ControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  reverse: number; // 0..1
  steer: number; // -1 (left) .. 1 (right)
  handbrake: boolean;
  nitro: boolean;
  headlightsToggle?: boolean;
  leftIndicator?: boolean;
  rightIndicator?: boolean;
}

export interface TrafficDot {
  x: number;
  z: number;
  yaw: number;
}

export interface TelemetrySnapshot {
  speedKmh: number;
  rpm: number; // 0..1
  gear: string; // 'R', 'N', '1'..'7'
  nitro: number; // 0..100
  nitroActive: boolean;
  condition: number; // 0..100
  driftScore: number;
  activeDrift: number;
  drifting: boolean;
  headlightsOn: boolean;
  leftIndicator: boolean;
  rightIndicator: boolean;
  surface: SurfaceType;
  districtName: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraMode: CameraMode;
  weather: WeatherMode;
  fps: number;
  trafficDots: TrafficDot[];
  rivalDots: TrafficDot[];
  mission: {
    id: string;
    title: string;
    mode: MissionMode;
    timer: number;
    timeLimit: number;
    progress: number;
    total: number;
    targetScore?: number;
    nextTarget: { x: number; z: number } | null;
    distanceToTarget: number;
    bearingAngle: number; // relative radians to player forward
    position?: number;
    totalRacers?: number;
  } | null;
  bannerText: string | null;
  repairNearby: boolean;
}

export interface MissionResult {
  success: boolean;
  title: string;
  mode: MissionMode;
  missionId: string;
  reward: number;
  timeSeconds: number;
  score: number;
  topSpeedKmh: number;
  damagePercent: number;
  summary: string;
  isNewBest: boolean;
}
