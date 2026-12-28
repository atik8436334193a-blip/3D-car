import RAPIER from '@dimforge/rapier3d-compat';
import { ControlInput, SurfaceType, VehicleCustomization, VehicleSpec } from './types';
import { BuildingCollider } from './worldManager';

export interface PhysicsState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  speedMs: number;
  speedKmh: number;
  forwardSpeed: number;
  lateralSpeed: number;
  slipAngle: number;
  steerAngle: number;
  wheelSpin: number;
  rpm: number; // 0..1
  gear: string;
  gearIndex: number; // -1 = R, 0 = N, 1..7
  nitro: number; // 0..100
  nitroActive: boolean;
  condition: number; // 0..100
  drifting: boolean;
  driftScore: number;
  activeDrift: number;
  bodyPitch: number;
  bodyRoll: number;
  suspensionBounce: number;
  reversing: boolean;
  braking: boolean;
  lastImpact: number;
}

const SURFACE_GRIP: Record<SurfaceType, number> = {
  asphalt: 1.0,
  highway: 1.04,
  circuit: 1.16,
  concrete: 0.94,
  wet: 0.72,
  gravel: 0.76,
  sand: 0.62,
  grass: 0.68,
};

const SURFACE_DRAG: Record<SurfaceType, number> = {
  asphalt: 0.0,
  highway: 0.0,
  circuit: 0.0,
  concrete: 0.01,
  wet: 0.04,
  gravel: 0.14,
  sand: 0.28,
  grass: 0.2,
};

export class VehiclePhysics {
  public state: PhysicsState;
  private rapierWorld: RAPIER.World | null = null;
  private playerBody: RAPIER.RigidBody | null = null;
  private rapierReady = false;
  private colliders: BuildingCollider[] = [];
  private worldRadius = 600;

  private bounceVel = 0;
  private prevForwardSpeed = 0;
  private driftBankTimer = 0;
  private carHalfWidth = 1.05;
  private carHalfLength = 2.35;

  constructor() {
    this.state = this.createInitialState(0, 36, 0);
  }

  private createInitialState(x: number, z: number, yaw: number): PhysicsState {
    return {
      x,
      y: 0,
      z,
      yaw,
      vx: 0,
      vz: 0,
      speedMs: 0,
      speedKmh: 0,
      forwardSpeed: 0,
      lateralSpeed: 0,
      slipAngle: 0,
      steerAngle: 0,
      wheelSpin: 0,
      rpm: 0.14,
      gear: '1',
      gearIndex: 1,
      nitro: 100,
      nitroActive: false,
      condition: 100,
      drifting: false,
      driftScore: 0,
      activeDrift: 0,
      bodyPitch: 0,
      bodyRoll: 0,
      suspensionBounce: 0,
      reversing: false,
      braking: false,
      lastImpact: 0,
    };
  }

  public async initRapier(colliders: BuildingCollider[], worldRadius: number): Promise<void> {
    this.colliders = colliders;
    this.worldRadius = worldRadius;
    try {
      await RAPIER.init();
      const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
      // Static ground plane
      const groundDesc = RAPIER.ColliderDesc.cuboid(900, 0.5, 900).setTranslation(0, -0.5, 0);
      world.createCollider(groundDesc);

      // Register all building/bridge/tunnel static colliders
      for (const c of colliders) {
        const desc = RAPIER.ColliderDesc.cuboid(c.halfW, c.height / 2, c.halfD).setTranslation(
          c.x,
          c.height / 2,
          c.z
        );
        world.createCollider(desc);
      }

      // Player kinematic-synced dynamic capsule/box collider for accurate Rapier checks
      const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(this.state.x, 0.9, this.state.z)
        .setLinearDamping(0.25)
        .setAngularDamping(2.0);
      this.playerBody = world.createRigidBody(bodyDesc);
      const colDesc = RAPIER.ColliderDesc.cuboid(1.05, 0.65, 2.35).setRestitution(0.25);
      world.createCollider(colDesc, this.playerBody);

      this.rapierWorld = world;
      this.rapierReady = true;
    } catch {
      // Fall back smoothly to deterministic AABB solver if WASM blocked
      this.rapierReady = false;
    }
  }

  public reset(x: number, z: number, yaw: number, spec: VehicleSpec): void {
    this.state = this.createInitialState(x, z, yaw);
    this.carHalfWidth = spec.dimensions.width * 0.5;
    this.carHalfLength = spec.dimensions.length * 0.48;
    this.prevForwardSpeed = 0;
    this.bounceVel = 0;
    this.driftBankTimer = 0;
    if (this.playerBody) {
      this.playerBody.setTranslation({ x, y: 0.9, z }, true);
      this.playerBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
      this.playerBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  }

  public repairFull(): void {
    this.state.condition = 100;
    this.state.nitro = 100;
  }

  public step(
    dt: number,
    input: ControlInput,
    spec: VehicleSpec,
    customization: VehicleCustomization,
    surface: SurfaceType
  ): { impactIntensity: number; gearChanged: boolean } {
    const s = this.state;
    const prevGear = s.gearIndex;
    let impactIntensity = 0;

    // Performance upgrade multipliers (0..3)
    const engMult = 1 + customization.upgrades.engine * 0.1;
    const brkMult = 1 + customization.upgrades.brakes * 0.12;
    const hndMult = 1 + customization.upgrades.handling * 0.1;
    const nitMult = 1 + customization.upgrades.nitro * 0.14;

    const maxSpeedMs = (spec.stats.maxSpeedKmh * engMult) / 3.6;
    const accelForce = spec.stats.acceleration * engMult;
    const brakeForce = spec.stats.braking * brkMult;
    const surfaceGrip = SURFACE_GRIP[surface] ?? 1;
    const surfaceDrag = SURFACE_DRAG[surface] ?? 0;

    // Forward & Right unit vectors (heading yaw=0 faces -Z)
    const fx = -Math.sin(s.yaw);
    const fz = -Math.cos(s.yaw);
    const rx = Math.cos(s.yaw);
    const rz = -Math.sin(s.yaw);

    // Decompose current velocity into local car frame
    let forwardVel = s.vx * fx + s.vz * fz;
    let lateralVel = s.vx * rx + s.vz * rz;

    // Smooth steering input
    const targetSteer = input.steer * 0.62;
    const steerRate = input.steer === 0 ? 10 : 7.5;
    s.steerAngle += (targetSteer - s.steerAngle) * (1 - Math.exp(-dt * steerRate));

    // Nitro handling
    const wantsNitro = input.nitro && s.nitro > 1 && input.throttle > 0.1;
    s.nitroActive = wantsNitro;
    const nitroBoost = wantsNitro ? spec.stats.nitroPower * (1 + customization.upgrades.nitro * 0.05) : 1.0;
    if (wantsNitro) {
      s.nitro = Math.max(0, s.nitro - (24 / nitMult) * dt);
    } else {
      const regen = s.drifting ? 15 : 5.5;
      s.nitro = Math.min(100, s.nitro + regen * dt);
    }

    // Throttle / Brake / Reverse longitudinal force
    s.braking = false;
    s.reversing = false;
    const effectiveMaxMs = wantsNitro ? maxSpeedMs * 1.24 : maxSpeedMs;

    if (input.throttle > 0.02) {
      const speedRatio = Math.min(1, Math.max(0, forwardVel) / effectiveMaxMs);
      const torqueCurve = 1.15 - speedRatio * 0.62;
      forwardVel += accelForce * torqueCurve * nitroBoost * input.throttle * dt;
    }

    if (input.brake > 0.02) {
      if (forwardVel > 1.2) {
        s.braking = true;
        forwardVel = Math.max(0, forwardVel - brakeForce * surfaceGrip * input.brake * dt);
      } else {
        s.reversing = true;
        forwardVel -= accelForce * 0.55 * input.brake * dt;
      }
    }

    if (input.reverse > 0.02) {
      if (forwardVel > 1.5) {
        s.braking = true;
        forwardVel = Math.max(0, forwardVel - brakeForce * surfaceGrip * input.reverse * dt);
      } else {
        s.reversing = true;
        forwardVel -= accelForce * 0.6 * input.reverse * dt;
      }
    }

    if (input.handbrake) {
      s.braking = true;
      forwardVel *= Math.exp(-dt * 2.1);
    }

    // Aerodynamic drag & rolling resistance
    const drag = 0.0012 * forwardVel * Math.abs(forwardVel) + (0.28 + surfaceDrag * 2.6) * forwardVel;
    forwardVel -= drag * dt;

    // Speed clamps
    forwardVel = Math.max(-24, Math.min(effectiveMaxMs, forwardVel));
    if (Math.abs(forwardVel) < 0.08 && input.throttle < 0.02 && input.reverse < 0.02 && input.brake < 0.02) {
      forwardVel = 0;
    }

    // Steering angular velocity (speed-sensitive, crisp at both city & highway speeds)
    const speedAbs = Math.abs(forwardVel);
    const turnDir = forwardVel >= -0.2 ? 1 : -1;
    const speedFactor = Math.min(1, speedAbs / 6.5) * (1 - Math.min(0.45, speedAbs / 120));
    const handbrakeBonus = input.handbrake ? 1.55 : 1.0;
    const yawRate = -s.steerAngle * 2.65 * spec.stats.handling * hndMult * speedFactor * handbrakeBonus * turnDir;
    s.yaw += yawRate * dt;

    // Lateral tire grip vs drifting slip
    const driftGripMult = input.handbrake
      ? 0.28
      : Math.abs(s.steerAngle) > 0.35 && speedAbs > 14
        ? 0.62 - (spec.stats.driftFactor - 0.5) * 0.22
        : 1.0;
    const latFriction = 6.8 * spec.stats.grip * hndMult * surfaceGrip * driftGripMult;
    lateralVel *= Math.exp(-dt * Math.max(0.85, latFriction));

    // Recompute world velocity from new heading
    const nfx = -Math.sin(s.yaw);
    const nfz = -Math.cos(s.yaw);
    const nrx = Math.cos(s.yaw);
    const nrz = -Math.sin(s.yaw);

    // Slight tail slide push when turning aggressively or holding handbrake
    if ((input.handbrake || (Math.abs(s.steerAngle) > 0.3 && speedAbs > 18)) && forwardVel > 6) {
      lateralVel += s.steerAngle * spec.stats.driftFactor * (input.handbrake ? 6.5 : 2.1) * dt;
    }

    s.vx = nfx * forwardVel + nrx * lateralVel;
    s.vz = nfz * forwardVel + nrz * lateralVel;

    // Integrate position
    s.x += s.vx * dt;
    s.z += s.vz * dt;

    // World perimeter soft bounce (ocean/mountain edge)
    const distFromOrigin = Math.hypot(s.x, s.z);
    if (distFromOrigin > this.worldRadius) {
      const nx = s.x / distFromOrigin;
      const nz = s.z / distFromOrigin;
      s.x = nx * this.worldRadius;
      s.z = nz * this.worldRadius;
      const dot = s.vx * nx + s.vz * nz;
      if (dot > 0) {
        s.vx -= 1.4 * dot * nx;
        s.vz -= 1.4 * dot * nz;
        impactIntensity = Math.max(impactIntensity, Math.min(1, dot / 26));
      }
    }

    // Building/tunnel/bridge collision response (matches Rapier static colliders)
    const carR = Math.max(this.carHalfWidth, 1.35);
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const closestX = Math.max(c.x - c.halfW, Math.min(s.x, c.x + c.halfW));
      const closestZ = Math.max(c.z - c.halfD, Math.min(s.z, c.z + c.halfD));
      const dx = s.x - closestX;
      const dz = s.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < carR * carR) {
        const dist = Math.sqrt(distSq);
        let nx = 0;
        let nz = 1;
        let push = carR - dist;
        if (dist > 0.001) {
          nx = dx / dist;
          nz = dz / dist;
        } else {
          // Inside box fallback
          const penX = c.halfW - Math.abs(s.x - c.x);
          const penZ = c.halfD - Math.abs(s.z - c.z);
          if (penX < penZ) {
            nx = s.x >= c.x ? 1 : -1;
            nz = 0;
            push = penX + carR;
          } else {
            nx = 0;
            nz = s.z >= c.z ? 1 : -1;
            push = penZ + carR;
          }
        }
        s.x += nx * push;
        s.z += nz * push;

        const vn = s.vx * nx + s.vz * nz;
        if (vn < 0) {
          const hit = Math.min(1, Math.abs(vn) / 28);
          if (hit > 0.14) {
            impactIntensity = Math.max(impactIntensity, hit);
            s.condition = Math.max(0, s.condition - hit * 9.5);
          }
          s.vx -= 1.42 * vn * nx;
          s.vz -= 1.42 * vn * nz;
          s.vx *= 0.78;
          s.vz *= 0.78;
        }
      }
    }

    // Sync & step Rapier3D physics world so body queries stay authoritative
    if (this.rapierReady && this.rapierWorld && this.playerBody) {
      this.playerBody.setTranslation({ x: s.x, y: 0.9, z: s.z }, true);
      this.playerBody.setLinvel({ x: s.vx, y: 0, z: s.vz }, true);
      this.rapierWorld.step();
    }

    // Recompute local readouts after collisions
    const postFx = -Math.sin(s.yaw);
    const postFz = -Math.cos(s.yaw);
    const postRx = Math.cos(s.yaw);
    const postRz = -Math.sin(s.yaw);
    s.forwardSpeed = s.vx * postFx + s.vz * postFz;
    s.lateralSpeed = s.vx * postRx + s.vz * postRz;
    s.speedMs = Math.hypot(s.vx, s.vz);
    s.speedKmh = s.speedMs * 3.6;
    s.wheelSpin -= (s.forwardSpeed / spec.dimensions.wheelRadius) * dt;
    s.slipAngle = s.speedMs > 2 ? Math.atan2(s.lateralSpeed, Math.max(1, Math.abs(s.forwardSpeed))) : 0;

    // Drifting detection & live score banking
    const slipAbs = Math.abs(s.slipAngle);
    const isDriftingNow = s.speedKmh > 28 && (slipAbs > 0.2 || (input.handbrake && slipAbs > 0.1));
    s.drifting = isDriftingNow;
    if (isDriftingNow) {
      const rate = 220 + s.speedKmh * 3.8 + slipAbs * 520;
      s.activeDrift += rate * dt;
      this.driftBankTimer = 1.2;
    } else if (s.activeDrift > 0) {
      this.driftBankTimer -= dt;
      if (this.driftBankTimer <= 0) {
        s.driftScore += Math.round(s.activeDrift);
        s.activeDrift = 0;
      }
    }

    // Automatic 7-speed gearbox + RPM simulation
    if (s.forwardSpeed < -0.5) {
      s.gearIndex = -1;
      s.gear = 'R';
      s.rpm = Math.min(1, 0.2 + Math.abs(s.forwardSpeed) / 22);
    } else if (s.speedKmh < 2 && input.throttle < 0.05) {
      s.gearIndex = 0;
      s.gear = 'N';
      s.rpm = 0.14;
    } else {
      const thresholds = [0, 48, 92, 140, 192, 248, 305, 480];
      let g = 1;
      for (let i = 1; i <= 7; i++) {
        if (s.speedKmh >= thresholds[i - 1]) g = i;
      }
      s.gearIndex = g;
      s.gear = String(g);
      const low = thresholds[g - 1];
      const high = thresholds[g];
      const frac = Math.min(1, Math.max(0, (s.speedKmh - low) / Math.max(1, high - low)));
      s.rpm = 0.28 + frac * 0.68 + (wantsNitro ? 0.06 : 0);
    }

    // Suspension pitch, roll, and bump dynamics
    const accelG = (s.forwardSpeed - this.prevForwardSpeed) / Math.max(0.008, dt);
    this.prevForwardSpeed = s.forwardSpeed;
    const stiff = spec.stats.suspensionStiffness;
    const targetPitch = THREE.MathUtils_clamp(-accelG * 0.0038 / stiff, -0.09, 0.09);
    const targetRoll = THREE.MathUtils_clamp(s.steerAngle * (s.speedMs / 36) * 0.14 / stiff, -0.12, 0.12);
    const sk = 1 - Math.exp(-dt * 9);
    s.bodyPitch += (targetPitch - s.bodyPitch) * sk;
    s.bodyRoll += (targetRoll - s.bodyRoll) * sk;

    // Road micro-bump on off-road / high speed
    const bumpAmp = surface === 'sand' || surface === 'grass' || surface === 'gravel' ? 0.06 : 0.008;
    const targetBounce = (Math.sin(s.x * 0.8 + s.z * 0.6) * bumpAmp) * Math.min(1, s.speedMs / 12);
    const springF = (targetBounce - s.suspensionBounce) * 140 - this.bounceVel * 12;
    this.bounceVel += springF * dt;
    s.suspensionBounce += this.bounceVel * dt;
    if (impactIntensity > 0.2) {
      this.bounceVel += impactIntensity * 1.4;
      s.lastImpact = performance.now();
    }

    return {
      impactIntensity,
      gearChanged: prevGear !== s.gearIndex && prevGear >= 1 && s.gearIndex >= 1,
    };
  }

  public applyTrafficImpulse(nx: number, nz: number, push: number, speedDiff: number): number {
    this.state.x += nx * push;
    this.state.z += nz * push;
    this.state.vx += nx * Math.min(12, speedDiff * 0.45);
    this.state.vz += nz * Math.min(12, speedDiff * 0.45);
    const hit = Math.min(1, speedDiff / 24);
    if (hit > 0.12) {
      this.state.condition = Math.max(0, this.state.condition - hit * 6.5);
    }
    return hit;
  }

  public dispose(): void {
    if (this.rapierWorld) {
      this.rapierWorld.free();
      this.rapierWorld = null;
      this.playerBody = null;
    }
  }
}

function THREE_MathUtils_clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
const THREE = { MathUtils_clamp: THREE_MathUtils_clamp };
