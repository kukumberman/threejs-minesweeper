import { CanvasTexture } from "three";
import { Painter } from "./Painter";

export class MagicMaskPainter extends Painter {
  public static debug: boolean = false;
  public canvasTexture: CanvasTexture;

  constructor(width: number, height: number) {
    super(width, height);
    this.canvasTexture = new CanvasTexture(this.canvas);
    if (MagicMaskPainter.debug) {
      document.body.appendChild(this.canvas);
    }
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

  public resize(width: number, height: number) {
    const canvas = this.canvas;
    canvas.width = Math.floor(width);
    canvas.height = Math.floor(height);

    this.canvasTexture.dispose();
    this.canvasTexture = new CanvasTexture(canvas);
  }

  private forceUpdate() {
    this.canvasTexture.needsUpdate = true;
  }
}
