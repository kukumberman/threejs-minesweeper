import * as THREE from "three";
import { VRButton } from "three/addons/webxr/VRButton.js";
import { XRControllerModelFactory } from "three/examples/jsm/Addons.js";
import MinesweeperService from "./core/minesweeper/MinesweeperService";
import { MinesweeperState } from "./core/minesweeper/enums";
import { generateFontAtlas } from "./core/font";
import skybox from "/Sky_Anime_03_Day_a.png";
import vertexShader from "./shaders/base.vertex.glsl";
import fragmentShader from "./shaders/minesweeper.fragment.glsl";

type XRControllerEvent = {
  type: string;
  target: THREE.XRTargetRaySpace;
  data: XRInputSource;
};

const htmlColors = [
  "",
  "#0000FF", // 1
  "#008000", // 2
  "#FF0000", // 3
  "#000080", // 4
  "#800000", // 5
  "#008080", // 6
  "#000000", // 7
  "#808080", // 8
];

const colors = htmlColors.map((hexStr) => {
  const color = new THREE.Color(hexStr).convertLinearToSRGB();
  return color;
});

export default class App {
  private renderer!: THREE.WebGLRenderer;
  private camera!: THREE.PerspectiveCamera;
  private scene!: THREE.Scene;
  private clock!: THREE.Clock;

  private readonly textureLoader = new THREE.TextureLoader();

  private readonly mousePosition = new THREE.Vector2(0, 0);
  private readonly mousePositionNdc = new THREE.Vector2(0, 0);
  private readonly tempMatrix = new THREE.Matrix4();
  private readonly raycaster = new THREE.Raycaster();

  private readonly controllers: THREE.XRTargetRaySpace[] = [];
  private activeControllerIndex: number = 0;
  private interactivePlane!: THREE.Mesh;
  private readonly mousePositionOverPlane01 = new THREE.Vector2(0, 0);
  private dataTexture!: THREE.DataTexture;

  private service!: MinesweeperService;

  public get canvas() {
    return this.renderer.domElement;
  }

  public create(width: number, height: number, pixelRatio: number) {
    this.service = new MinesweeperService();
    this.service.StartGame(
      {
        Width: 9,
        Height: 9,
        BombCount: 6,
      },
      0
    );

    this.clock = new THREE.Clock(false);

    this.renderer = new THREE.WebGLRenderer();
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType("local-floor");
    this.renderer.xr.addEventListener("sessionstart", this.onSessionStart.bind(this));
    this.renderer.xr.addEventListener("sessionend", this.onSessionEnd.bind(this));

    this.camera = new THREE.PerspectiveCamera(90, width / height, 0.01, 100);
    this.camera.layers.enable(0);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x101010);

    this.setupScene();

    this.setMousePosition(0, 0);

    this.service.AddListener(() => {
      this.syncState();
    });
  }

  public mount(container: HTMLElement) {
    container.appendChild(this.renderer.domElement);
    container.appendChild(VRButton.createButton(this.renderer));
  }

  public setSize(width: number, height: number) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public setMousePosition(x: number, y: number) {
    this.mousePosition.set(x, y);

    const canvas = this.renderer.domElement;
    this.mousePositionNdc.x = (this.mousePosition.x / canvas.width) * 2 - 1;
    this.mousePositionNdc.y = -(this.mousePosition.y / canvas.height) * 2 + 1;
  }

  public handleMouseDown(evt: MouseEvent) {
    if (evt.button == 0) {
      if (this.hasIntersection()) {
        this.service.RevealCell(this.getCellIndexUnderMouse());
      }
    } else if (evt.button == 2) {
      if (this.hasIntersection()) {
        this.service.FlagCell(this.getCellIndexUnderMouse());
      }
    }
  }

  public handleMouseUp(evt: MouseEvent) {
    //
  }

  public handleKeyboard(evt: KeyboardEvent) {
    if (evt.code === "KeyR") {
      this.service.Restart();
    }
  }

  public start() {
    this.clock.start();
    this.renderer.setAnimationLoop(this.render.bind(this));
  }

  private onUpdate() {
    if (this.renderer.xr.isPresenting) {
      const controller = this.renderer.xr.getController(this.activeControllerIndex);
      this.tempMatrix.identity().extractRotation(controller.matrixWorld);
      this.raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
      this.raycaster.ray.direction.set(0, 0, -1).applyMatrix4(this.tempMatrix);
    } else {
      this.raycaster.setFromCamera(this.mousePositionNdc, this.camera);
    }

    const intersections = this.raycaster.intersectObject(this.interactivePlane, false);

    if (intersections.length > 0 && intersections[0].distance < 2) {
      const intersection = intersections[0];
      const uv = intersection.uv!;
      this.mousePositionOverPlane01.set(uv.x, uv.y);
    } else {
      this.mousePositionOverPlane01.set(-1, -1);
    }

    const material = this.interactivePlane.material as THREE.ShaderMaterial;
    const uniform = material.uniforms["u_mousePosition01"];
    uniform.value[0] = this.mousePositionOverPlane01.x;
    uniform.value[1] = this.mousePositionOverPlane01.y;
  }

  private render() {
    this.onUpdate();
    this.renderer.render(this.scene, this.camera);
  }

  private setupScene() {
    this.scene.add(new THREE.HemisphereLight(0xa5a5a5, 0x898989, 3));

    const light = new THREE.DirectionalLight(0xffffff, 3);
    light.position.set(1, 1, 1).normalize();
    this.scene.add(light);

    const gridHelper = new THREE.GridHelper(10, 10, 0x00ff00, 0x808080);
    this.scene.add(gridHelper);

    this.camera.position.set(0, 1.6, 0);

    this.createSkybox();
    this.createPlane();
    this.createControllers();
  }

  private createSkybox() {
    const texture = this.textureLoader.load(skybox);

    const geometry = new THREE.SphereGeometry(50, 60, 40);
    geometry.scale(-1, 1, 1);

    const material = new THREE.MeshBasicMaterial({
      map: texture,
    });

    const mesh = new THREE.Mesh(geometry, material);
    this.scene.add(mesh);
  }

  private createPlane() {
    const width = this.service.Width;
    const height = this.service.Height;

    const cell1 = this.textureLoader.load("/minesweeper/cell 1.png");
    const cell2 = this.textureLoader.load("/minesweeper/cell 2.png");
    const bombTexture = this.textureLoader.load("/minesweeper/bomb_1f4a3.png");
    const flagTexture = this.textureLoader.load("/minesweeper/triangular-flag_1f6a9.png");

    [cell1, cell2, bombTexture, flagTexture].forEach((texture) => {
      texture.minFilter = THREE.NearestFilter;
      texture.magFilter = THREE.NearestFilter;
    });

    this.dataTexture = this.createTexture(width, height);
    this.syncState();

    const fontAtlas = generateFontAtlas({
      font: "150px Verdana",
      chars: "0123456789", // [48, 57]
      shape: [1024, 1024],
      step: [200, 200],
      debug: false,
    });

    const fontUvs = [] as any;

    fontAtlas.characterInfo.forEach((c) => {
      fontUvs.push(new THREE.Vector2(...c.uvBottomLeft));
      fontUvs.push(new THREE.Vector2(...c.uvBottomRight));
      fontUvs.push(new THREE.Vector2(...c.uvTopRight));
      fontUvs.push(new THREE.Vector2(...c.uvTopLeft));
    });

    const fontTexture = new THREE.CanvasTexture(fontAtlas.canvas);
    fontTexture.minFilter = THREE.NearestFilter;
    fontTexture.magFilter = THREE.NearestFilter;

    const planeMaterial = new THREE.ShaderMaterial({
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      uniforms: {
        u_colors: {
          value: colors,
        },
        u_mousePosition01: {
          value: [0, 0],
        },
        u_gridSize: {
          value: [width, height],
        },
        u_runtimeTexture: {
          value: this.dataTexture,
        },
        u_cellTexture0: {
          value: cell1,
        },
        u_cellTexture1: {
          value: cell2,
        },
        u_bombTexture: {
          value: bombTexture,
        },
        u_flagTexture: {
          value: flagTexture,
        },
        u_fontTexture: {
          value: fontTexture,
        },
        u_fontUvs: {
          value: fontUvs,
        },
      },
    });
    planeMaterial.transparent = true;

    const cellSizeWorldUnits = 0.1;

    const geometry = new THREE.PlaneGeometry(cellSizeWorldUnits * width, cellSizeWorldUnits * height);
    this.interactivePlane = new THREE.Mesh(geometry, planeMaterial);
    this.interactivePlane.position.set(0, 1.6, -1);
    this.scene.add(this.interactivePlane);
  }

  private createControllers() {
    const controllerModelFactory = new XRControllerModelFactory();

    [0, 1].forEach((idx) => {
      const controller = this.renderer.xr.getController(idx);

      controller.userData.index = idx;

      controller.addEventListener("connected", (evt) => {
        const controller = evt.target;
        controller.add(buildController(evt.data)!);
        controller.userData.gamepad = evt.data.gamepad;
        controller.children[0].visible = controller.userData.index === this.activeControllerIndex;
      });

      controller.addEventListener("disconnected", (evt) => {
        evt.target.remove(evt.target.children[0]);
      });

      controller.addEventListener("selectstart", this.onSelectStart.bind(this));
      controller.addEventListener("selectend", this.onSelectEnd.bind(this));
      controller.addEventListener("squeezestart", this.onSqueezeStart.bind(this));
      controller.addEventListener("squeezeend", this.onSqueezeEnd.bind(this));

      this.controllers.push(controller);
      this.scene.add(controller);

      const controllerGrip = this.renderer.xr.getControllerGrip(idx);
      const model = controllerModelFactory.createControllerModel(controllerGrip);
      controllerGrip.add(model);

      this.scene.add(controllerGrip);
    });
  }

  private createTexture(width: number, height: number) {
    const size = width * height;
    const data = new Uint8Array(4 * size);
    const texture = new THREE.DataTexture(data, width, height);
    texture.flipY = true;
    texture.needsUpdate = true;

    for (let i = 0; i < size; i++) {
      const stride = i * 4;
      data[stride] = 0;
      data[stride + 1] = 0;
      data[stride + 2] = 0;
      data[stride + 3] = 255;
    }

    return texture;
  }

  private updateControllerRayVisibility() {
    this.controllers.forEach((controller) => {
      controller.children[0].visible = controller.userData.index === this.activeControllerIndex;
    });
  }

  private onSelectStart(evt: XRControllerEvent) {
    const controller = evt.target;
    const index = controller.userData.index;

    if (index !== this.activeControllerIndex) {
      this.activeControllerIndex = index;
      this.updateControllerRayVisibility();
    } else {
      if (this.hasIntersection()) {
        this.service.RevealCell(this.getCellIndexUnderMouse());
        if (this.service.State === MinesweeperState.Defeat) {
          vibrate(controller, 1, 200);
        } else if (this.service.State === MinesweeperState.Win) {
          this.controllers.forEach((controller) => vibrate(controller, 0.5, 500));
        }
      }
    }
  }

  private onSelectEnd(evt: XRControllerEvent) {
    //
  }

  private onSqueezeStart(evt: XRControllerEvent) {
    const controller = evt.target;
    const index = controller.userData.index;

    if (index !== this.activeControllerIndex) {
      this.activeControllerIndex = index;
      this.updateControllerRayVisibility();
    } else {
      this.service.Restart();
    }
  }

  private onSqueezeEnd(evt: XRControllerEvent) {
    //
  }

  private onSessionStart() {
    // set height position as eye view
    setTimeout(() => {
      const camera = this.renderer.xr.getCamera();
      this.interactivePlane.position.setY(camera.position.y);
    }, 10);
  }

  private onSessionEnd() {
    // restore height position as it was before
    // but no effect, camera has same position as XR camera
    this.interactivePlane.position.setY(this.camera.position.y);
  }

  private hasIntersection() {
    return (
      this.mousePositionOverPlane01.x > 0 &&
      this.mousePositionOverPlane01.x < 1 &&
      this.mousePositionOverPlane01.y > 0 &&
      this.mousePositionOverPlane01.y < 1
    );
  }

  private syncState() {
    fillColors(this.dataTexture.source.data.data, this.service);
    this.dataTexture.needsUpdate = true;
  }

  private getCellIndexUnderMouse() {
    const x = Math.floor(this.mousePositionOverPlane01.x * this.service.Width);
    const y = Math.floor((1 - this.mousePositionOverPlane01.y) * this.service.Height);
    const index = y * this.service.Height + x;
    return index;
  }
}

function buildController(data: XRInputSource) {
  let geometry, material;

  switch (data.targetRayMode) {
    case "tracked-pointer":
      geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, -1], 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute([0.5, 0.5, 0.5, 0, 0, 0], 3));

      material = new THREE.LineBasicMaterial({
        vertexColors: true,
        blending: THREE.AdditiveBlending,
      });

      return new THREE.Line(geometry, material);

    case "gaze":
      geometry = new THREE.RingGeometry(0.02, 0.04, 32).translate(0, 0, -1);
      material = new THREE.MeshBasicMaterial({
        opacity: 0.5,
        transparent: true,
      });
      return new THREE.Mesh(geometry, material);
  }
}

function vibrate(controller: any, intensity01: number, durationMs: number) {
  const gamepad = controller.userData.gamepad as Gamepad;
  const supportHaptic =
    "hapticActuators" in gamepad && gamepad.hapticActuators != null && gamepad.hapticActuators.length > 0;

  if (supportHaptic) {
    // @ts-ignore
    gamepad.hapticActuators[0].pulse(intensity01, durationMs);
  }
}

function fillColors(data: Uint8Array, service: MinesweeperService) {
  if (data.length != service.CellCount * 4) {
    throw "Can not populate color byte array due to size mismatch";
  }

  for (let i = 0, length = service.CellCount; i < length; i++) {
    const cell = service.CellAt(i);
    const stride = i * 4;
    data[stride + 0] = cell.IsRevealed ? 0 : 255;
    data[stride + 1] = cell.IsFlag ? 100 : cell.IsBomb ? 200 : 0;
    data[stride + 2] = cell.BombNeighborCount;
    data[stride + 3] = 255;
  }
}
