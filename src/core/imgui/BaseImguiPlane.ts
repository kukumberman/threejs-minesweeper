export interface BaseImguiPlane {
  name: string;
  get sceneObject(): THREE.Mesh;
  get id(): string;
  init(arg: any): void;
  dispose(): void;
  needsRender(): boolean;
  render(ms: number): void;
  renderBegin(): void;
  renderEnd(): void;
  setMouseDown(index: number, value: boolean): void;
  setLeftMouseDown(value: boolean): void;
  setRightMouseDown(value: boolean): void;
  setNormalizedMousePositionXY(x01: number, y01: number): void;
  createMesh(): void;
  setDisplayArea(left: number, top: number, width: number, height: number): void;
}
