import * as THREE from "three";

export type WireframeFactoryProps = {
  depthTest: boolean;
  transparent: boolean;
  opacity: number;
  color: THREE.Color;
};

export class WireframeFactory {
  public static readonly ObjectName: string = "Wireframe";

  constructor(public readonly props: WireframeFactoryProps) {
    //
  }

  public create(geometry: THREE.BufferGeometry) {
    const wireframe = new THREE.WireframeGeometry(geometry);
    const line = new THREE.LineSegments(wireframe);
    const material = line.material as THREE.LineBasicMaterial;
    material.depthTest = this.props.depthTest;
    material.transparent = this.props.transparent;
    material.opacity = this.props.opacity;
    material.color = this.props.color;
    line.name = WireframeFactory.ObjectName;
    return line;
  }
}
