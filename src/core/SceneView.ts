import * as THREE from "three";
import { WireframeFactory } from "./WireframeFactory";

// todo: listen to scene hierarchy events (currently not supported)

export enum DrawCameraMode {
  Shaded,
  ShadedWireframe,
}

export class SceneView {
  public static readonly DrawModeDisplayNames = [
    //
    DrawCameraMode[DrawCameraMode.Shaded],
    DrawCameraMode[DrawCameraMode.ShadedWireframe],
  ];

  private _scene: THREE.Scene;

  private _cameraMode: DrawCameraMode = DrawCameraMode.Shaded;

  private _shadedWireframeFactory = new WireframeFactory({
    depthTest: true,
    color: new THREE.Color(0, 0, 0),
    transparent: true,
    opacity: 0.5,
  });

  constructor(scene: THREE.Scene) {
    this._scene = scene;
  }

  public get cameraMode() {
    return this._cameraMode;
  }

  public set cameraMode(value: DrawCameraMode) {
    if (this._cameraMode === value) {
      return;
    }
    this._cameraMode = value;
    this.updateShadedWireframeMode();
  }

  private updateShadedWireframeMode() {
    if (this._cameraMode == DrawCameraMode.ShadedWireframe) {
      this._scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.name !== WireframeFactory.ObjectName) {
            obj.add(this._shadedWireframeFactory.create(obj.geometry));
          }
        }
      });
    } else {
      this._scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const wireframe = obj.getObjectByName(WireframeFactory.ObjectName) as THREE.LineSegments;
          if (wireframe !== undefined) {
            wireframe.removeFromParent();
            wireframe.geometry.dispose();
          }
        }
      });
    }
  }
}
