import * as THREE from "three";

export type WireframeFactoryProps = {
  depthTest: boolean;
  transparent: boolean;
  opacity: number;
  color: THREE.Color;
};

export class WireframeFactory {
  public static readonly ObjectName: string = "Wireframe";

  private _material: THREE.LineBasicMaterial;

  constructor(public readonly props: WireframeFactoryProps) {
    this._material = new THREE.LineBasicMaterial({
      depthTest: this.props.depthTest,
      transparent: this.props.transparent,
      opacity: this.props.opacity,
      color: this.props.color,
    });
  }

  public create(geometry: THREE.BufferGeometry) {
    const wireframe = new THREE.WireframeGeometry(geometry);
    const line = new THREE.LineSegments(wireframe, this._material);
    line.name = WireframeFactory.ObjectName;
    return line;
  }
}
