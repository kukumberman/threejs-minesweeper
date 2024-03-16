import { BaseImguiPlane } from "./BaseImguiPlane";

// todo: fix (remove) @ts-ignore

export class ImguiPlaneUtility {
  public static Cast(object: THREE.Object3D): BaseImguiPlane | null {
    // @ts-ignore
    if (object.isImguiPlane === true) {
      // @ts-ignore
      return object.imguiPlane as BaseImguiPlane;
    }
    return null;
  }

  public static Init(object: THREE.Object3D, imguiPlane: BaseImguiPlane) {
    // @ts-ignore
    object.isImguiPlane = true;
    // @ts-ignore
    object.imguiPlane = imguiPlane;
  }
}
