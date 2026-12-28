import * as THREE from 'three';
import { MissionDef, MissionResult, TrafficDot } from './types';
import { buildTrafficCarMesh } from './vehicleBuilder';

interface RivalCar {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  x: number;
  z: number;
  yaw: number;
  wpIndex: number;
  speed: number;
  maxSpeed: number;
  finished: boolean;
}

export class MissionManager {
  public group = new THREE.Group();
  public activeMission: MissionDef | null = null;
  public timer = 0;
  public wpIndex = 0;
  public rivalDots: TrafficDot[] = [];

  private gateMesh: THREE.Group;
  private beaconRing: THREE.Mesh;
  private beaconCol: THREE.Mesh;
  private rivals: RivalCar[] = [];
  private finished = false;
  private topSpeedRecorded = 0;

  constructor() {
    this.gateMesh = new THREE.Group();
    const ringGeo = new THREE.TorusGeometry(6.2, 0.36, 10, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#06b6d4', transparent: true, opacity: 0.9 });
    this.beaconRing = new THREE.Mesh(ringGeo, ringMat);
    this.beaconRing.rotation.x = Math.PI / 2;
    this.beaconRing.position.y = 0.8;

    const colGeo = new THREE.CylinderGeometry(5.6, 5.6, 26, 24, 1, true);
    const colMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.beaconCol = new THREE.Mesh(colGeo, colMat);
    this.beaconCol.position.y = 13;

    this.gateMesh.add(this.beaconRing, this.beaconCol);
    this.gateMesh.visible = false;
    this.group.add(this.gateMesh);
  }

  public start(mission: MissionDef): void {
    this.clearRivals();
    this.activeMission = mission;
    this.timer = 0;
    this.wpIndex = 0;
    this.finished = false;
    this.topSpeedRecorded = 0;

    if (mission.waypoints.length > 0 && mission.mode !== 'drift') {
      const wp = mission.waypoints[0];
      this.gateMesh.position.set(wp.x, 0, wp.z);
      this.gateMesh.visible = true;
      const color = mission.mode === 'delivery' ? '#10b981' : mission.mode === 'time_trial' ? '#f59e0b' : '#06b6d4';
      (this.beaconRing.material as THREE.MeshBasicMaterial).color.set(color);
      (this.beaconCol.material as THREE.MeshBasicMaterial).color.set(color);
    } else {
      this.gateMesh.visible = false;
    }

    // Spawn 3 AI rivals for Street Racing mode
    if (mission.mode === 'street_race') {
      const colors = ['#ef4444', '#f59e0b', '#a855f7'];
      colors.forEach((col, idx) => {
        const mesh = buildTrafficCarMesh(col, false);
        const rx = mission.spawn.x + (idx === 0 ? 7 : idx === 1 ? -4 : 7);
        const rz = mission.spawn.z - (idx === 0 ? 0 : idx === 1 ? 8 : 8);
        mesh.group.position.set(rx, 0, rz);
        mesh.group.rotation.y = mission.spawn.yaw;
        this.group.add(mesh.group);
        this.rivals.push({
          group: mesh.group,
          wheels: mesh.wheels,
          x: rx,
          z: rz,
          yaw: mission.spawn.yaw,
          wpIndex: 0,
          speed: 0,
          maxSpeed: 42 + idx * 4.5,
          finished: false,
        });
      });
    }
  }

  private clearRivals(): void {
    this.rivals.forEach((r) => {
      this.group.remove(r.group);
    });
    this.rivals = [];
    this.rivalDots = [];
  }

  public stop(): void {
    this.activeMission = null;
    this.gateMesh.visible = false;
    this.clearRivals();
    this.finished = false;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerYaw: number,
    speedKmh: number,
    driftTotal: number,
    condition: number,
    onCheckpoint: () => void
  ): {
    result: MissionResult | null;
    nextTarget: { x: number; z: number } | null;
    distanceToTarget: number;
    bearingAngle: number;
    position: number;
    totalRacers: number;
  } {
    const m = this.activeMission;
    if (!m || m.mode === 'free_roam' || this.finished) {
      return {
        result: null,
        nextTarget: null,
        distanceToTarget: 0,
        bearingAngle: 0,
        position: 1,
        totalRacers: 1,
      };
    }

    this.timer += dt;
    this.topSpeedRecorded = Math.max(this.topSpeedRecorded, speedKmh);

    // Animate beacon ring
    if (this.gateMesh.visible) {
      this.beaconRing.position.y = 0.8 + Math.sin(this.timer * 3.5) * 0.25;
      this.beaconRing.scale.setScalar(1 + Math.sin(this.timer * 2.5) * 0.04);
    }

    // Update AI rivals
    this.rivalDots = [];
    let rivalsAhead = 0;
    for (const r of this.rivals) {
      if (!r.finished && m.waypoints.length > 0) {
        const target = m.waypoints[r.wpIndex];
        const dx = target.x - r.x;
        const dz = target.z - r.z;
        const dist = Math.hypot(dx, dz);
        if (dist < (target.radius ?? 14)) {
          r.wpIndex += 1;
          if (r.wpIndex >= m.waypoints.length) {
            r.finished = true;
          }
        } else {
          const desiredYaw = Math.atan2(-dx, -dz);
          let diff = desiredYaw - r.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          r.yaw += diff * Math.min(1, dt * 5);
          const cornerSlow = Math.abs(diff) > 0.55 ? 0.58 : 1;
          const tgtSpd = r.maxSpeed * cornerSlow;
          r.speed += (tgtSpd - r.speed) * Math.min(1, dt * 1.4);
          r.x += -Math.sin(r.yaw) * r.speed * dt;
          r.z += -Math.cos(r.yaw) * r.speed * dt;
          r.group.position.set(r.x, 0, r.z);
          r.group.rotation.y = r.yaw;
          for (const w of r.wheels) w.rotation.x -= (r.speed / 0.36) * dt;
        }
      }
      this.rivalDots.push({ x: r.x, z: r.z, yaw: r.yaw });
      if (r.finished || r.wpIndex > this.wpIndex) {
        rivalsAhead += 1;
      } else if (r.wpIndex === this.wpIndex && m.waypoints[this.wpIndex]) {
        const wp = m.waypoints[this.wpIndex];
        if (Math.hypot(wp.x - r.x, wp.z - r.z) < Math.hypot(wp.x - playerX, wp.z - playerZ)) {
          rivalsAhead += 1;
        }
      }
    }

    const damagePercent = Math.round(100 - condition);

    // Check failure: Delivery integrity
    if (m.mode === 'delivery' && m.maxDamageAllowed !== undefined && damagePercent > m.maxDamageAllowed) {
      this.finished = true;
      return {
        result: {
          success: false,
          title: m.title,
          mode: m.mode,
          missionId: m.id,
          reward: 0,
          timeSeconds: this.timer,
          score: 0,
          topSpeedKmh: Math.round(this.topSpeedRecorded),
          damagePercent,
          summary: 'Cargo integrity dropped below minimum threshold.',
          isNewBest: false,
        },
        nextTarget: null,
        distanceToTarget: 0,
        bearingAngle: 0,
        position: 1,
        totalRacers: 1,
      };
    }

    // Drift challenge victory
    if (m.mode === 'drift' && m.targetScore && driftTotal >= m.targetScore) {
      this.finished = true;
      return {
        result: {
          success: true,
          title: m.title,
          mode: m.mode,
          missionId: m.id,
          reward: m.reward,
          timeSeconds: this.timer,
          score: Math.round(driftTotal),
          topSpeedKmh: Math.round(this.topSpeedRecorded),
          damagePercent,
          summary: `Target drift score achieved in ${this.timer.toFixed(1)}s.`,
          isNewBest: true,
        },
        nextTarget: null,
        distanceToTarget: 0,
        bearingAngle: 0,
        position: 1,
        totalRacers: 1,
      };
    }

    // Waypoint progression
    let nextTarget: { x: number; z: number } | null = null;
    let distToTarget = 0;
    let bearingAngle = 0;
    if (m.mode !== 'drift' && this.wpIndex < m.waypoints.length) {
      const wp = m.waypoints[this.wpIndex];
      nextTarget = { x: wp.x, z: wp.z };
      const dx = wp.x - playerX;
      const dz = wp.z - playerZ;
      distToTarget = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(-dx, -dz);
      bearingAngle = targetYaw - playerYaw;
      while (bearingAngle > Math.PI) bearingAngle -= Math.PI * 2;
      while (bearingAngle < -Math.PI) bearingAngle += Math.PI * 2;

      if (distToTarget <= (wp.radius ?? 14)) {
        this.wpIndex += 1;
        onCheckpoint();
        if (this.wpIndex >= m.waypoints.length) {
          this.finished = true;
          this.gateMesh.visible = false;
          const pos = 1 + rivalsAhead;
          const placeMult = m.mode === 'street_race' ? (pos === 1 ? 1.0 : pos === 2 ? 0.6 : 0.35) : 1.0;
          return {
            result: {
              success: true,
              title: m.title,
              mode: m.mode,
              missionId: m.id,
              reward: Math.round(m.reward * placeMult),
              timeSeconds: this.timer,
              score: Math.round(driftTotal + Math.max(0, (m.timeLimit - this.timer) * 40)),
              topSpeedKmh: Math.round(this.topSpeedRecorded),
              damagePercent,
              summary:
                m.mode === 'street_race'
                  ? `Finished P${pos} of ${this.rivals.length + 1} in ${this.timer.toFixed(1)}s.`
                  : `All checkpoints cleared in ${this.timer.toFixed(1)}s.`,
              isNewBest: true,
            },
            nextTarget: null,
            distanceToTarget: 0,
            bearingAngle: 0,
            position: pos,
            totalRacers: this.rivals.length + 1,
          };
        } else {
          const next = m.waypoints[this.wpIndex];
          this.gateMesh.position.set(next.x, 0, next.z);
        }
      }
    }

    // Check timeout failure
    if (m.timeLimit > 0 && this.timer >= m.timeLimit) {
      this.finished = true;
      this.gateMesh.visible = false;
      return {
        result: {
          success: false,
          title: m.title,
          mode: m.mode,
          missionId: m.id,
          reward: 0,
          timeSeconds: this.timer,
          score: Math.round(driftTotal),
          topSpeedKmh: Math.round(this.topSpeedRecorded),
          damagePercent,
          summary: m.mode === 'drift' ? 'Time expired before reaching drift target.' : 'Time expired before reaching finish gate.',
          isNewBest: false,
        },
        nextTarget: null,
        distanceToTarget: 0,
        bearingAngle: 0,
        position: 1 + rivalsAhead,
        totalRacers: this.rivals.length + 1,
      };
    }

    return {
      result: null,
      nextTarget,
      distanceToTarget: Math.round(distToTarget),
      bearingAngle,
      position: 1 + rivalsAhead,
      totalRacers: this.rivals.length + 1,
    };
  }

  public dispose(): void {
    this.clearRivals();
    this.beaconRing.geometry.dispose();
    (this.beaconRing.material as THREE.Material).dispose();
    this.beaconCol.geometry.dispose();
    (this.beaconCol.material as THREE.Material).dispose();
  }
}
