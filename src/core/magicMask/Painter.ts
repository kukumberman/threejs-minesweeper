export class Painter {
  private _canvas: HTMLCanvasElement;
  private _ctx: CanvasRenderingContext2D;

  private _radius: number = 0;
  private _smoothness: number = 0;

  private _mode = true;

  constructor(width: number, height: number) {
    this._canvas = document.createElement("canvas");
    this._ctx = this._canvas.getContext("2d")!;
    this.resize(width, height);

    this._radius = 100;
    this._smoothness = 10;
  }

  public get canvas() {
    return this._canvas;
  }

  public get radius() {
    return this._radius;
  }

  public set radius(value: number) {
    this._radius = value;
  }

  public get smoothness() {
    return this._smoothness;
  }

  public set smoothness(value: number) {
    this._smoothness = value;
  }

  public resize(width: number, height: number) {
    this._canvas.width = width;
    this._canvas.height = height;
  }

  public circleAt(x: number, y: number) {
    this.circle(x, y, this._radius, this._smoothness);
  }

  public clearBlack() {
    this._ctx.fillStyle = "black";
    this._ctx.fillRect(0, 0, this._canvas.width, this._canvas.height);
  }

  public circle(x: number, y: number, radius: number, smoothness: number) {
    const baseColor = this._mode ? "#FFFFFF" : "#000000";
    const opaque = baseColor + "FF";
    const transparent = baseColor + "00";

    const innerRadius = Math.max(1, radius - smoothness);
    const gradient = this._ctx.createRadialGradient(x, y, innerRadius, x, y, radius);
    gradient.addColorStop(0, opaque);
    gradient.addColorStop(1, transparent);

    this.internalCircle(x, y, radius);
    this._ctx.fillStyle = gradient;
    this._ctx.fill();
  }

  private internalCircle(x: number, y: number, radius: number) {
    this._ctx.beginPath();
    this._ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
    this._ctx.closePath();
  }

  public switchToPaint() {
    this._mode = true;
  }

  public switchToErase() {
    this._mode = false;
  }
}
