import * as THREE from 'three';
import { CameraMode } from './types';

export class CameraController {
  public mode: CameraMode = 'chase';
  private camera: THREE.PerspectiveCamera;
  private smoothPos = new THREE.Vector3(0, 6, 48);
  private smoothLook = new THREE.Vector3(0, 1.5, 36);
  private currentFov = 62;
  private orbitAngle = 0.65;
  private shakeIntensity = 0;

  // Reusable scratch vectors (zero GC in render loop)
  private desiredPos = new THREE.Vector3();
  private desiredLook = new THREE.Vector3();
  private forward = new THREE.Vector3();
  private right = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
  }

  public cycleMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'cockpit', 'hood', 'cinematic'];
    const next = order[(order.indexOf(this.mode) + 1) % order.length];
    this.mode = next;
    return next;
  }

  public addShake(amount: number): void {
    this.shakeIntensity = Math.min(1.4, this.shakeIntensity + amount);
  }

  public snapToVehicle(pos: THREE.Vector3, yaw: number): void {
    this.forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    this.smoothPos.copy(pos).addScaledVector(this.forward, -8.5);
    this.smoothPos.y += 3.2;
    this.smoothLook.copy(pos).addScaledVector(this.forward, 4.5);
    this.smoothLook.y += 1.2;
    this.camera.position.copy(this.smoothPos);
    this.camera.lookAt(this.smoothLook);
  }

  public updateMenuShowcase(dt: number, pos: THREE.Vector3, yaw: number): void {
    this.orbitAngle += dt * 0.24;
    const dist = 7.4;
    const h = 2.55 + Math.sin(this.orbitAngle * 0.7) * 0.35;
    this.desiredPos.set(
      pos.x + Math.sin(this.orbitAngle + yaw) * dist,
      pos.y + h,
      pos.z + Math.cos(this.orbitAngle + yaw) * dist
    );
    this.desiredLook.set(pos.x, pos.y + 1.15, pos.z);
    const k = 1 - Math.exp(-dt * 4);
    this.smoothPos.lerp(this.desiredPos, k);
    this.smoothLook.lerp(this.desiredLook, k);
    this.camera.position.copy(this.smoothPos);
    this.camera.lookAt(this.smoothLook);

    const targetFov = 54;
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov += (targetFov - this.currentFov) * k;
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  public updateDriving(
    dt: number,
    pos: THREE.Vector3,
    yaw: number,
    speedKmh: number,
    slipAngle: number,
    nitroActive: boolean,
    cockpitOffset: THREE.Vector3,
    hoodOffset: THREE.Vector3,
    bodyRoll: number,
    bodyPitch: number
  ): void {
    this.forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    this.right.crossVectors(this.forward, this.up).normalize();

    const speedNorm = Math.min(1, Math.abs(speedKmh) / 340);

    if (this.mode === 'chase') {
      const dist = 7.2 + speedNorm * 1.9 + (nitroActive ? 1.1 : 0);
      const height = 2.65 + speedNorm * 0.45;
      const lateralDriftLag = THREE.MathUtils.clamp(slipAngle * 1.8, -1.6, 1.6);

      this.desiredPos
        .copy(pos)
        .addScaledVector(this.forward, -dist)
        .addScaledVector(this.right, lateralDriftLag);
      this.desiredPos.y = pos.y + height;

      this.desiredLook
        .copy(pos)
        .addScaledVector(this.forward, 8.5 + speedNorm * 5)
        .addScaledVector(this.up, 1.35);

      const posK = 1 - Math.exp(-dt * 9.5);
      const lookK = 1 - Math.exp(-dt * 12);
      this.smoothPos.lerp(this.desiredPos, posK);
      this.smoothLook.lerp(this.desiredLook, lookK);
      this.camera.position.copy(this.smoothPos);
      this.camera.lookAt(this.smoothLook);
      this.camera.rotation.z += -slipAngle * 0.04;
    } else if (this.mode === 'cockpit') {
      this.desiredPos
        .copy(pos)
        .addScaledVector(this.right, cockpitOffset.x)
        .addScaledVector(this.up, cockpitOffset.y + bodyPitch * 0.1)
        .addScaledVector(this.forward, -cockpitOffset.z);
      this.desiredLook
        .copy(this.desiredPos)
        .addScaledVector(this.forward, 26)
        .addScaledVector(this.up, -0.4);
      this.camera.position.copy(this.desiredPos);
      this.camera.lookAt(this.desiredLook);
      this.camera.rotation.z += bodyRoll * 0.35;
    } else if (this.mode === 'hood') {
      this.desiredPos
        .copy(pos)
        .addScaledVector(this.right, hoodOffset.x)
        .addScaledVector(this.up, hoodOffset.y)
        .addScaledVector(this.forward, -hoodOffset.z);
      this.desiredLook
        .copy(this.desiredPos)
        .addScaledVector(this.forward, 32)
        .addScaledVector(this.up, -0.5);
      this.camera.position.copy(this.desiredPos);
      this.camera.lookAt(this.desiredLook);
      this.camera.rotation.z += bodyRoll * 0.25;
    } else {
      // Cinematic sweeping follow cam
      this.orbitAngle += dt * 0.42;
      const d = 10.5 + speedNorm * 2.5;
      this.desiredPos.set(
        pos.x + Math.sin(yaw + this.orbitAngle * 0.6) * d,
        pos.y + 3.8 + Math.sin(this.orbitAngle) * 1.4,
        pos.z + Math.cos(yaw + this.orbitAngle * 0.6) * d
      );
      this.desiredLook.copy(pos).addScaledVector(this.up, 1.1);
      const k = 1 - Math.exp(-dt * 4.5);
      this.smoothPos.lerp(this.desiredPos, k);
      this.smoothLook.lerp(this.desiredLook, k);
      this.camera.position.copy(this.smoothPos);
      this.camera.lookAt(this.smoothLook);
    }

    // Impact shake decay
    if (this.shakeIntensity > 0.005) {
      const s = this.shakeIntensity * 0.32;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.7;
      this.shakeIntensity *= Math.exp(-dt * 9);
    } else {
      this.shakeIntensity = 0;
    }

    // Dynamic FOV widening with speed & nitro
    const baseFov = this.mode === 'cockpit' ? 70 : this.mode === 'hood' ? 68 : 60;
    const targetFov = baseFov + speedNorm * 14 + (nitroActive ? 9 : 0);
    const fovK = 1 - Math.exp(-dt * 6);
    if (Math.abs(this.currentFov - targetFov) > 0.04) {
      this.currentFov += (targetFov - this.currentFov) * fovK;
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }
}
