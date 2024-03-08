import * as THREE from "three";
import Mathf from "./Mathf";

export class FirstPersonLocomotion {
  private _camera: THREE.Object3D;
  private _euler = new THREE.Euler(0, 0, 0, "YXZ");
  private _vector = new THREE.Vector3(0, 0, 0);

  public simulateHumanoid = true;

  constructor(camera: THREE.Object3D) {
    this._camera = camera;
  }

  public moveForward(distance: number) {
    if (this.simulateHumanoid) {
      // move forward parallel to the xz-plane
      // assumes camera.up is y-up
      this._vector.setFromMatrixColumn(this._camera.matrix, 0);
      this._vector.crossVectors(this._camera.up, this._vector);
    } else {
      this._vector.set(0, 0, -1).applyQuaternion(this._camera.quaternion);
    }
    this._camera.position.addScaledVector(this._vector, distance);
  }

  public moveRight(distance: number) {
    this._vector.setFromMatrixColumn(this._camera.matrix, 0);
    this._camera.position.addScaledVector(this._vector, distance);
  }

  public moveUp(distance: number) {
    this._vector.set(0, 1, 0);

    if (!this.simulateHumanoid) {
      this._vector.applyQuaternion(this._camera.quaternion);
    }

    this._camera.position.addScaledVector(this._vector, distance);
  }

  public rotate(pitch: number, yaw: number) {
    this._euler.setFromQuaternion(this._camera.quaternion);
    this._euler.x -= pitch;
    this._euler.y -= yaw;

    const HALF_PI = Math.PI * 0.5;

    if (this.simulateHumanoid) {
      this._euler.x = Mathf.clamp(this._euler.x, -HALF_PI, HALF_PI);
    } else {
      // todo: idk how to fix
    }

    this._camera.quaternion.setFromEuler(this._euler);
  }
}
