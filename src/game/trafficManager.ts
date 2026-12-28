import * as THREE from 'three';
import { buildTrafficCarMesh } from './vehicleBuilder';
import { TrafficDot } from './types';
import { TrafficSignalState } from './worldManager';

interface TrafficCar {
  group: THREE.Group;
  brakeMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  wheels: THREE.Mesh[];
  routeIndex: number;
  waypointIndex: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  targetSpeed: number;
  laneOffset: number;
  desiredLaneOffset: number;
  laneTimer: number;
  braking: boolean;
}

const ROUTES: Array<Array<[number, number]>> = [
  // Inner Downtown Loop (clockwise)
  [
    [7, 133],
    [7, -133],
    [173, -133],
    [173, 133],
  ],
  // Inner Downtown Loop (counter)
  [
    [-7, -133],
    [-7, 133],
    [-173, 133],
    [-173, -133],
  ],
  // Outer Highway & Coast Loop
  [
    [-333, 293],
    [333, 293],
    [333, -413],
    [-333, -413],
  ],
  // East-West Boulevard shuttle
  [
    [-320, 6],
    [320, 6],
    [320, -6],
    [-320, -6],
  ],
];

const TRAFFIC_COLORS = [
  '#94a3b8',
  '#334155',
  '#0284c7',
  '#b91c1c',
  '#e2e8f0',
  '#d97706',
  '#059669',
];

export class TrafficManager {
  public group = new THREE.Group();
  private cars: TrafficCar[] = [];
  public dots: TrafficDot[] = [];

  constructor(count: number) {
    for (let i = 0; i < count; i++) {
      const routeIndex = i % ROUTES.length;
      const route = ROUTES[routeIndex];
      const wpIdx = i % route.length;
      const nextWp = route[(wpIdx + 1) % route.length];
      const t = (i * 0.37) % 1;
      const x = route[wpIdx][0] + (nextWp[0] - route[wpIdx][0]) * t;
      const z = route[wpIdx][1] + (nextWp[1] - route[wpIdx][1]) * t;
      const yaw = Math.atan2(-(nextWp[0] - x), -(nextWp[1] - z));

      const built = buildTrafficCarMesh(TRAFFIC_COLORS[i % TRAFFIC_COLORS.length], i % 5 === 0);
      built.group.position.set(x, 0, z);
      built.group.rotation.y = yaw;
      this.group.add(built.group);

      this.cars.push({
        ...built,
        routeIndex,
        waypointIndex: (wpIdx + 1) % route.length,
        x,
        z,
        yaw,
        speed: 14 + (i % 4) * 2.5,
        targetSpeed: 15 + (i % 4) * 2.5,
        laneOffset: 0,
        desiredLaneOffset: 0,
        laneTimer: 3 + (i % 5) * 2,
        braking: false,
      });
      this.dots.push({ x, z, yaw });
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    signals: TrafficSignalState[],
    headlightsOn: boolean
  ): { hit: boolean; nx: number; nz: number; push: number; speedDiff: number } {
    let playerHit = { hit: false, nx: 0, nz: 0, push: 0, speedDiff: 0 };

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      const route = ROUTES[c.routeIndex];
      const wp = route[c.waypointIndex];
      const dx = wp[0] - c.x;
      const dz = wp[1] - c.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 10) {
        c.waypointIndex = (c.waypointIndex + 1) % route.length;
      }

      const desiredYaw = Math.atan2(-dx, -dz);
      let angleDiff = desiredYaw - c.yaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      c.yaw += angleDiff * Math.min(1, dt * 4.5);

      const fx = -Math.sin(c.yaw);
      const fz = -Math.cos(c.yaw);

      // Periodic subtle lane change
      c.laneTimer -= dt;
      if (c.laneTimer <= 0) {
        c.laneTimer = 5 + Math.random() * 6;
        c.desiredLaneOffset = Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? 3.5 : -3.5;
      }
      c.laneOffset += (c.desiredLaneOffset - c.laneOffset) * Math.min(1, dt * 1.4);

      // Check obstacle braking (player + traffic signals + car ahead)
      let desiredSpd = c.targetSpeed;
      const pDx = playerX - c.x;
      const pDz = playerZ - c.z;
      const pDist = Math.hypot(pDx, pDz);
      const pAhead = pDx * fx + pDz * fz;
      if (pDist < 16 && pAhead > 2 && Math.abs(pDx * fz - pDz * fx) < 3.6) {
        desiredSpd = 0;
      }

      // Obey traffic signal intersections
      for (let s = 0; s < signals.length; s++) {
        const sig = signals[s];
        const sDx = sig.x - c.x;
        const sDz = sig.z - c.z;
        const sDist = Math.hypot(sDx, sDz);
        const sAhead = sDx * fx + sDz * fz;
        if (sDist < 22 && sDist > 12 && sAhead > 8) {
          const movingNS = Math.abs(fz) > Math.abs(fx);
          const red = (movingNS && sig.phase !== 'ns_green') || (!movingNS && sig.phase !== 'ew_green');
          if (red) desiredSpd = 0;
        }
      }

      // Avoid running into another traffic car ahead
      for (let j = 0; j < this.cars.length; j++) {
        if (i === j) continue;
        const o = this.cars[j];
        const oDx = o.x - c.x;
        const oDz = o.z - c.z;
        const oDist = Math.hypot(oDx, oDz);
        if (oDist < 14) {
          const ahead = oDx * fx + oDz * fz;
          const side = Math.abs(oDx * fz - oDz * fx);
          if (ahead > 2 && side < 2.8) {
            desiredSpd = Math.min(desiredSpd, Math.max(0, o.speed - 4));
          }
        }
      }

      // Slow smoothly on sharp corners
      if (Math.abs(angleDiff) > 0.45) {
        desiredSpd = Math.min(desiredSpd, 9);
      }

      c.braking = desiredSpd < c.speed - 1.2;
      const accel = c.braking ? 18 : 6.5;
      if (c.speed < desiredSpd) {
        c.speed = Math.min(desiredSpd, c.speed + accel * dt);
      } else {
        c.speed = Math.max(desiredSpd, c.speed - accel * dt);
      }

      c.x += fx * c.speed * dt;
      c.z += fz * c.speed * dt;

      // Update mesh transform & lights
      c.group.position.set(c.x, 0, c.z);
      c.group.rotation.y = c.yaw;
      c.brakeMat.emissiveIntensity = c.braking ? 2.6 : headlightsOn ? 0.8 : 0.25;
      c.headMat.emissiveIntensity = headlightsOn ? 2.0 : 0.2;
      for (let w = 0; w < c.wheels.length; w++) {
        c.wheels[w].rotation.x -= (c.speed / 0.36) * dt;
      }

      this.dots[i].x = c.x;
      this.dots[i].z = c.z;
      this.dots[i].yaw = c.yaw;

      // Player-traffic collision check
      if (pDist < 3.6) {
        const nx = pDist > 0.01 ? pDx / pDist : 1;
        const nz = pDist > 0.01 ? pDz / pDist : 0;
        const push = 3.6 - pDist;
        c.x -= nx * push * 0.45;
        c.z -= nz * push * 0.45;
        c.speed *= 0.35;
        playerHit = {
          hit: true,
          nx,
          nz,
          push: push * 0.75,
          speedDiff: Math.max(8, c.speed + 12),
        };
      }
    }

    return playerHit;
  }

  public dispose(): void {
    this.cars.forEach((c) => {
      c.brakeMat.dispose();
      c.headMat.dispose();
    });
  }
}
