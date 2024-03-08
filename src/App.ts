import * as THREE from "three";
import { VRButton } from "three/addons/webxr/VRButton.js";
import { XRControllerModelFactory } from "three/examples/jsm/Addons.js";
import MinesweeperService from "./core/minesweeper/MinesweeperService";
import { MinesweeperState } from "./core/minesweeper/enums";
import { generateFontAtlas } from "./core/font";
import skybox from "/Sky_Anime_03_Day_a.png";
import vertexShader from "./shaders/base.vertex.glsl";
import fragmentShader from "./shaders/minesweeper.fragment.glsl";
import { minesweeperColors } from "./core/minesweeper/utils";
import * as ImGui from "./imgui-js/imgui";
import { ImGuiInstance } from "./imgui/ImGuiInstance";
import { ImguiPlane } from "./core/ImguiPlane";
import { imguiMinesweeperGrid } from "./core/minesweeper/imgui";
import { getEulerRotation, prettyEuler, prettyVector3 } from "./core/utils";
import { WireframeFactory } from "./core/WireframeFactory";

type XRControllerEvent = {
  type: string;
  target: THREE.XRTargetRaySpace;
  data: XRInputSource;
};

type MinesweeperImGuiProps = {
  Width: number;
  Height: number;
  BombCount: number;
  Seed: number;
};

const RAYCAST_LAYER = 5;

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

  private readonly raycastDistance = 2;
  private readonly intersections = [] as THREE.Intersection[];
  private intersection: THREE.Intersection | null = null;

  private readonly controllers: THREE.XRTargetRaySpace[] = [];
  private activeControllerIndex: number = 0;
  private interactivePlane!: THREE.Mesh;
  private readonly mousePositionOverPlane01 = new THREE.Vector2(0, 0);
  private dataTexture!: THREE.DataTexture;

  private service!: MinesweeperService;

  private imguiPlane!: ImguiPlane;
  private imguiPlaneTemp!: ImguiPlane;

  private imguiMinesweeperProps: MinesweeperImGuiProps = {
    Width: 16,
    Height: 9,
    BombCount: 10,
    Seed: 0,
  };

  // todo: display "Shading Mode" as enum
  private shadedWireframe: boolean = false;
  private shadedWireframeFactory = new WireframeFactory({
    depthTest: true,
    color: new THREE.Color(0, 0, 0),
    transparent: true,
    opacity: 0.5,
  });

  public get canvas() {
    return this.renderer.domElement;
  }

  public activeCamera() {
    return this.renderer.xr.isPresenting ? this.renderer.xr.getCamera() : this.camera;
  }

  public create(width: number, height: number, pixelRatio: number) {
    const { Width, Height, BombCount, Seed } = this.imguiMinesweeperProps;
    this.service = new MinesweeperService();
    this.service.StartGame(
      {
        Width,
        Height,
        BombCount,
      },
      Seed
    );

    this.clock = new THREE.Clock(false);

    this.renderer = new THREE.WebGLRenderer();
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.xr.enabled = true;
    this.renderer.xr.setFramebufferScaleFactor(1.0);
    this.renderer.xr.setFoveation(1.0);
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
    if (this.renderer.xr.isPresenting) {
      return;
    }

    if (evt.button == 0) {
      if (this.hasIntersectionWithMinesweeperPlane()) {
        this.service.RevealCell(this.getCellIndexUnderMouse());
      }
    } else if (evt.button == 2) {
      if (this.hasIntersectionWithMinesweeperPlane()) {
        this.service.FlagCell(this.getCellIndexUnderMouse());
      }
    }

    this.processIntersectionWithImguiPlane((imguiPlane) => {
      imguiPlane.setMouseDown(evt.button, true);
    });
  }

  public handleMouseUp(evt: MouseEvent) {
    if (this.renderer.xr.isPresenting) {
      return;
    }

    this.processIntersectionWithImguiPlane((imguiPlane) => {
      imguiPlane.setMouseDown(evt.button, false);
    });
  }

  public handleKeyboard(evt: KeyboardEvent) {
    if (this.renderer.xr.isPresenting) {
      return;
    }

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

    this.intersections.length = 0;
    this.raycaster.intersectObject(this.scene, true, this.intersections);

    const raycast = this.intersections.length > 0 && this.intersections[0].distance < this.raycastDistance;
    if (raycast) {
      this.setCurrentIntersection(this.intersections[0]);
      const uv = this.intersection!.uv!;
      this.mousePositionOverPlane01.set(uv.x, uv.y);
    } else {
      this.setCurrentIntersection(null);
      this.mousePositionOverPlane01.set(-1, -1);
    }

    if (ImGuiInstance.isReady) {
      this.processIntersectionWithImguiPlane((imguiPlane) => {
        const x = this.mousePositionOverPlane01.x;
        const y = 1 - this.mousePositionOverPlane01.y;
        imguiPlane.setNormalizedMousePositionXY(x, y);
      });
    }

    /*
    if (this.renderer.xr.isPresenting) {
      const imguiMesh = this.imguiPlane.getSceneObject();
      const halfHeight = this.imguiPlane.height * 0.5;

      const controller = this.controllers[1 - this.activeControllerIndex];
      imguiMesh.position.copy(controller.position);
      imguiMesh.rotation.copy(controller.rotation);

      // test: middle bottom position of plane becames at controller origin
      const tempVector = new THREE.Vector3();
      tempVector.copy(imguiMesh.up).applyQuaternion(controller.quaternion);
      tempVector.multiplyScalar(halfHeight);
      imguiMesh.position.add(tempVector);
    }
    */

    const flag = this.hasIntersectionWithMinesweeperPlane();
    const material = this.interactivePlane.material as THREE.ShaderMaterial;
    const uniform = material.uniforms["u_mousePosition01"];
    uniform.value[0] = flag ? this.mousePositionOverPlane01.x : -1;
    uniform.value[1] = flag ? this.mousePositionOverPlane01.y : -1;

    // todo: performance problem, dont use CanvasTexture?
    const ms = this.clock.getElapsedTime() * 1000;
    this.imguiPlane.render(ms);
    this.imguiPlaneTemp.render(ms);
  }

  private setCurrentIntersection(value: THREE.Intersection | null) {
    if (this.intersection === null && value !== null) {
      this.intersection = value;
      this.onIntersectionBegin(this.intersection.object);
    } else if (this.intersection !== null && value === null) {
      this.onIntersectionEnd(this.intersection.object);
      this.intersection = null;
    } else if (this.intersection !== null && value !== null && this.intersection.object !== value.object) {
      this.onIntersectionEnd(this.intersection.object);
      this.intersection = value;
      this.onIntersectionBegin(this.intersection.object);
    } else {
      this.intersection = value;
    }
  }

  private onIntersectionBegin(object: THREE.Object3D) {
    console.log("enter", object.id);
  }

  private onIntersectionEnd(object: THREE.Object3D) {
    console.log("exit", object.id);
  }

  private processIntersectionWithImguiPlane(action: (arg: ImguiPlane) => void) {
    if (this.intersection !== null) {
      const imguiPlane = ImguiPlane.Cast(this.intersection.object);
      if (imguiPlane !== null) {
        action(imguiPlane);
        return true;
      }
    }
    return false;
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
    this.createImguiPlane();

    this.updateShadedWireframeMode();

    this.raycaster.layers.disableAll();
    this.raycaster.layers.enable(RAYCAST_LAYER);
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
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      uniforms: {
        u_colors: {
          value: minesweeperColors,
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

    const geometry = new THREE.PlaneGeometry(1, 1);
    this.interactivePlane = new THREE.Mesh(geometry, planeMaterial);
    this.interactivePlane.position.set(0, 1.6, -1);
    this.interactivePlane.layers.enable(RAYCAST_LAYER);
    this.scene.add(this.interactivePlane);

    this.syncState();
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

  private async createImguiPlane() {
    ImguiPlane.LAYER = RAYCAST_LAYER;

    this.imguiPlane = new ImguiPlane();
    this.imguiPlane.createMesh();
    this.imguiPlane.setDisplayPixelSize(500, 500);

    this.imguiPlane.position.set(this.imguiPlane.width * 0.5, 1.6, -0.5);
    this.scene.add(this.imguiPlane.getSceneObject());

    this.imguiPlaneTemp = new ImguiPlane();
    this.imguiPlaneTemp.createMesh();
    this.imguiPlaneTemp.setDisplayPixelSize(300, 300);
    this.imguiPlaneTemp.position.set(-0.5, 1.6, -0.5);
    this.scene.add(this.imguiPlaneTemp.getSceneObject());

    await ImGuiInstance.setup();

    this.imguiPlane.init(this.imguiRenderFunction.bind(this));
    this.imguiPlaneTemp.init(() => {
      let windowFlags = 0;
      windowFlags |= ImGui.WindowFlags.AlwaysAutoResize;

      ImGui.SetNextWindowPos(new ImGui.ImVec2(0, 0), ImGui.Cond.Once);

      const io = ImGui.GetIO();
      ImGui.Begin("Test");
      ImGui.Text(`MousePos: (${io.MousePos.x}, ${io.MousePos.y})`);
      ImGui.End();
    });

    // todo: temporary solution - "hide" secondary canvas on page
    document.body.style.overflow = "hidden";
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
      if (this.hasIntersectionWithMinesweeperPlane()) {
        this.service.RevealCell(this.getCellIndexUnderMouse());
        if (this.service.State === MinesweeperState.Defeat) {
          vibrate(controller, 1, 200);
        } else if (this.service.State === MinesweeperState.Win) {
          this.controllers.forEach((controller) => vibrate(controller, 0.5, 500));
        }
      } else {
        this.processIntersectionWithImguiPlane((imguiPlane) => {
          imguiPlane.setMouseDown(0, true);
        });
      }
    }
  }

  private onSelectEnd(evt: XRControllerEvent) {
    const controller = evt.target;
    const index = controller.userData.index;

    if (index === this.activeControllerIndex) {
      this.processIntersectionWithImguiPlane((imguiPlane) => {
        imguiPlane.setMouseDown(0, false);
      });
    }
  }

  private onSqueezeStart(evt: XRControllerEvent) {
    const controller = evt.target;
    const index = controller.userData.index;

    if (index !== this.activeControllerIndex) {
      this.activeControllerIndex = index;
      this.updateControllerRayVisibility();
    } else {
      this.service.Restart();
      this.processIntersectionWithImguiPlane((imguiPlane) => {
        imguiPlane.setMouseDown(2, true);
      });
    }
  }

  private onSqueezeEnd(evt: XRControllerEvent) {
    const controller = evt.target;
    const index = controller.userData.index;

    if (index == this.activeControllerIndex) {
      this.processIntersectionWithImguiPlane((imguiPlane) => {
        imguiPlane.setMouseDown(2, false);
      });
    }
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

  private hasIntersectionWith(object: THREE.Mesh) {
    return this.intersection !== null && this.intersection.object === object;
  }

  private hasIntersectionWithMinesweeperPlane() {
    return this.hasIntersectionWith(this.interactivePlane);
  }

  private syncState() {
    const width = this.service.Width;
    const height = this.service.Height;

    const material = this.interactivePlane.material as THREE.ShaderMaterial;
    const uniform = material.uniforms["u_gridSize"];
    uniform.value[0] = width;
    uniform.value[1] = height;

    try {
      fillColors(this.dataTexture.source.data.data, this.service);
      this.dataTexture.needsUpdate = true;
    } catch {
      this.dataTexture = this.createTexture(width, height);
      fillColors(this.dataTexture.source.data.data, this.service);
      material.uniforms["u_runtimeTexture"].value = this.dataTexture;
    }

    const cellSizeWorldUnits = 0.1;
    this.interactivePlane.scale.setX(cellSizeWorldUnits * this.service.Width);
    this.interactivePlane.scale.setY(cellSizeWorldUnits * this.service.Height);
  }

  private getCellIndexUnderMouse() {
    const x = Math.floor(this.mousePositionOverPlane01.x * this.service.Width);
    const y = Math.floor((1 - this.mousePositionOverPlane01.y) * this.service.Height);
    const index = y * this.service.Width + x;
    return index;
  }

  private imguiRenderFunction(instance: ImGuiInstance, time: number) {
    const io = ImGui.GetIO();
    let windowFlags = 0;
    windowFlags |= ImGui.WindowFlags.AlwaysAutoResize;
    windowFlags |= ImGui.WindowFlags.NoCollapse;

    ImGui.SetNextWindowPos(new ImGui.ImVec2(0, 0), ImGui.Cond.Once);

    ImGui.Begin("Title", null, windowFlags);

    ImGui.BulletText("Imgui");
    ImGui.Text(`Version: ${ImGui.GetVersion()}`);
    ImGui.Text(`Time: ${(time / 1000).toFixed(1)} s`);
    ImGui.Text(`Framerate: ${io.Framerate.toFixed(2)}`);
    ImGui.Text(`Framecount: ${ImGui.GetFrameCount()}`);
    ImGui.Text(`MousePos: (${io.MousePos.x}, ${io.MousePos.y})`);
    ImGui.Text(`Vertices: ${io.MetricsRenderVertices}`);
    ImGui.Text(`Indices: ${io.MetricsRenderIndices}`);
    ImGui.Text(`Triangles: ${io.MetricsRenderIndices / 3}`);

    ImGui.BulletText("THREE");
    ImGui.Text(`Drawcalls: ${this.renderer.info.render.calls}`);
    ImGui.Text(`Frame: ${this.renderer.info.render.frame}`);
    ImGui.Text(`Lines: ${this.renderer.info.render.lines}`);
    ImGui.Text(`Points: ${this.renderer.info.render.points}`);
    ImGui.Text(`Triangles: ${this.renderer.info.render.triangles}`);

    if (/* this.renderer.xr.isPresenting */ true) {
      const camera = this.activeCamera();
      ImGui.BulletText("XR");
      let foveation = this.renderer.xr.getFoveation() || 0;
      if (foveation !== undefined) {
        ImGui.Text("Foveation");
        if (ImGui.SliderFloat("##Foveation", (value = foveation) => (foveation = value), 0, 1)) {
          this.renderer.xr.setFoveation(foveation);
        }
      }
      ImGui.Text("Camera");
      ImGui.Text("Position");
      ImGui.Text(prettyVector3(camera.position));
      ImGui.Text("Rotation");
      const euler = getEulerRotation(camera.quaternion, new THREE.Euler());
      const eulerAnglesStr = prettyEuler(euler);
      ImGui.Text(eulerAnglesStr);
    }

    ImGui.BulletText("Shading Mode");
    if (ImGui.Checkbox("Shaded Wireframe", (_ = this.shadedWireframe) => (this.shadedWireframe = _))) {
      this.updateShadedWireframeMode();
    }

    ImGui.End();

    this.drawImguiMinesweeperWindow();

    const color = ImGui.ColorConvertFloat4ToU32(new ImGui.ImVec4(1, 1, 1, 1));
    ImGui.GetForegroundDrawList().AddCircleFilled(io.MousePos, 5, color);
  }

  private drawImguiMinesweeperWindow() {
    let windowFlags = 0;
    windowFlags |= ImGui.WindowFlags.AlwaysAutoResize;

    ImGui.Begin("Minesweeper", null, windowFlags);
    ImGui.SliderInt("Width", (_ = this.imguiMinesweeperProps.Width) => (this.imguiMinesweeperProps.Width = _), 2, 20);
    ImGui.SliderInt(
      "Height",
      (_ = this.imguiMinesweeperProps.Height) => (this.imguiMinesweeperProps.Height = _),
      2,
      20
    );
    ImGui.SliderInt(
      "Bomb count",
      (_ = this.imguiMinesweeperProps.BombCount) => (this.imguiMinesweeperProps.BombCount = _),
      2,
      20
    );

    ImGui.AlignTextToFramePadding();
    ImGui.Text("Seed");
    ImGui.SameLine();
    const spacing = ImGui.GetStyle().ItemInnerSpacing.x;
    ImGui.PushButtonRepeat(true);
    if (ImGui.ArrowButton("##left", ImGui.ImGuiDir.Left)) {
      this.imguiMinesweeperProps.Seed--;
    }
    ImGui.SameLine(0.0, spacing);
    if (ImGui.ArrowButton("##right", ImGui.ImGuiDir.Right)) {
      this.imguiMinesweeperProps.Seed++;
    }
    ImGui.PopButtonRepeat();
    ImGui.SameLine();
    ImGui.Text(`${this.imguiMinesweeperProps.Seed}`);

    if (ImGui.Button("Start")) {
      const { Width, Height, BombCount, Seed } = this.imguiMinesweeperProps;
      this.service.StartGame(
        {
          Width,
          Height,
          BombCount,
        },
        Seed
      );
    }

    ImGui.SameLine();
    if (ImGui.Button("Restart")) {
      this.imguiMinesweeperProps.Width = this.service.Width;
      this.imguiMinesweeperProps.Height = this.service.Height;
      this.imguiMinesweeperProps.BombCount = this.service.BombCount;
      this.imguiMinesweeperProps.Seed = this.service.Seed;
      this.service.Restart();
    }

    if (this.service.State === MinesweeperState.Defeat) {
      ImGui.Text("Defeat");
    } else if (this.service.State === MinesweeperState.Win) {
      ImGui.Text("Win");
    }

    ImGui.Dummy(new ImGui.ImVec2(0, 10));
    imguiMinesweeperGrid(this.service);
    ImGui.End();
  }

  private updateShadedWireframeMode() {
    // todo: listen to scene hierarchy events (currently not supported)
    if (this.shadedWireframe) {
      this.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.add(this.shadedWireframeFactory.create(obj.geometry));
        }
      });
    } else {
      this.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const wireframe = obj.getObjectByName(WireframeFactory.ObjectName);
          wireframe?.removeFromParent();
        }
      });
    }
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
