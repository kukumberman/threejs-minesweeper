import { CanvasTexture } from "three";
import { Painter } from "./Painter";

export class MagicMaskPainter extends Painter {
  public canvasTexture: CanvasTexture;

  constructor(width: number, height: number) {
    super(width, height);
    this.canvasTexture = new CanvasTexture(this.canvas);
  }

  public get normalizedRadius() {
    return super.radius / this.canvas.height;
  }

  public set normalizedRadius(value01: number) {
    super.radius = value01 * this.canvas.height;
  }

  public paintAtNormalizedCoord(x01: number, y01: number) {
    this.switchToPaint();
    super.circle(x01 * this.canvas.width, y01 * this.canvas.height, super.radius, super.smoothness);
    this.forceUpdate();
  }

  public eraseAtNormalizedCoord(x01: number, y01: number) {
    this.switchToErase();
    super.circle(x01 * this.canvas.width, y01 * this.canvas.height, super.radius, super.smoothness);
    this.forceUpdate();
  }

  public clearBlack() {
    super.clearBlack();
    this.forceUpdate();
  }

  private forceUpdate() {
    this.canvasTexture.needsUpdate = true;
  }
}
