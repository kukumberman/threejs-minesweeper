import * as THREE from "three";
import { GamepadWrapper, BUTTONS } from "gamepad-wrapper";
import { VRButton } from "three/addons/webxr/VRButton.js";
import { PointerLockControls, XRControllerModelFactory } from "three/examples/jsm/Addons.js";
import MinesweeperService from "./core/minesweeper/MinesweeperService";
import { MinesweeperState } from "./core/minesweeper/enums";
import skybox from "/Sky_Anime_03_Day_a.png";
import * as ImGui from "./imgui-js/imgui";
import { ImGuiInstance } from "./imgui/ImGuiInstance";
import { ImguiPlane } from "./core/ImguiPlane";
import { imguiMinesweeperGrid } from "./core/minesweeper/imgui";
import { getEulerRotation, prettyEuler, prettyVector3 } from "./core/utils";
import { WireframeFactory } from "./core/WireframeFactory";
import { MinesweeperPlane } from "./core/minesweeper/MinesweeperPlane";
import { FirstPersonLocomotion } from "./core/FirstPersonLocomotion";
import { MaskMode, PlaneWithMagicMask } from "./core/PlaneWithMagicMask";
import { ShaderManager } from "./core/ShaderManager";
import { SimpleKeyboard } from "./SimpleKeyboard";
import { BlurImageEffect } from "./core/BlurImageEffect";
import { PlaneWithGrabPass } from "./core/interactive/PlaneWithGrabPass";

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

type MagicMaskConfig = {
  selected: {
    key: string;
    blur: boolean;
    a: string;
    b: string;
  };
  collection: {
    [key: string]: {
      [key: string]: string;
    };
  };
};

const RAYCAST_LAYER = 5;
const CONFIG = {
  axisThreshold: 1e-3,
  moveSpeed: 2,
  lookSpeed: 2,
};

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
  private intersectionDebugObject!: THREE.Mesh;

  private readonly controllers: THREE.XRTargetRaySpace[] = [];
  private _activeControllerIndex: number = 0;
  private interactivePlane!: MinesweeperPlane;
  private readonly mousePositionOverPlane01 = new THREE.Vector2(0, 0);

  private service!: MinesweeperService;

  private imguiPlane!: ImguiPlane;
  private imguiPlaneTemp!: ImguiPlane;
  private renderImguiTemp: boolean = true;

  private imguiMinesweeperProps: MinesweeperImGuiProps = {
    Width: 16,
    Height: 9,
    BombCount: 10,
    Seed: 0,
  };

  private magicMask: PlaneWithMagicMask | null = null;
  private isPainting = false;
  private paintMode = true;

  // todo: display "Shading Mode" as enum
  private shadedWireframe: boolean = false;
  private shadedWireframeFactory = new WireframeFactory({
    depthTest: true,
    color: new THREE.Color(0, 0, 0),
    transparent: true,
    opacity: 0.5,
  });

  private standaloneGamepad: GamepadWrapper | null = null;
  private firstPersonLocomotion!: FirstPersonLocomotion;

  private controls!: PointerLockControls;
  private keyboard = new SimpleKeyboard();

  private isDragging: boolean = false;
  private dragParentObject: THREE.Object3D | null = null;
  private dragStartPositionOffset = new THREE.Vector3();
  private dragStartRotationOffset = new THREE.Quaternion();

  private velocity = new THREE.Vector3(0, 0, 0);
  private angularVelocity = new THREE.Vector2();

  private deltaTime = 0;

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

    this.firstPersonLocomotion = new FirstPersonLocomotion(this.camera);

    this.controls = new PointerLockControls(this.camera, this.renderer.domElement);
    this.scene.add(this.controls.getObject());

    new ShaderManager().installCustomChunks();

    this.setupScene();

    this.setMousePosition(0, 0);
  }

  public mount(container: HTMLElement) {
    container.appendChild(this.renderer.domElement);
    container.appendChild(VRButton.createButton(this.renderer));

    window.addEventListener("gamepadconnected", (evt) => {
      if (this.standaloneGamepad === null) {
        this.standaloneGamepad = new GamepadWrapper(evt.gamepad);
      }
    });

    window.addEventListener("gamepaddisconnected", (evt) => {
      if (this.standaloneGamepad !== null) {
        if (evt.gamepad.index === this.standaloneGamepad.gamepad.index) {
          this.standaloneGamepad = null;
        }
      }
    });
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

  public handleMouseWheel(evt: WheelEvent) {
    evt.preventDefault();
    this.magicMask?.changeRadiusInDirection(evt.deltaY);
  }

  public handleMouseDown(evt: MouseEvent) {
    if (this.renderer.xr.isPresenting) {
      return;
    }

    if (evt.button == 0) {
      this.processIntersectionWithMinesweeperPlane((plane) => {
        plane.service.RevealCell(this.getCellIndexUnderMouse(plane.service));
      });

      // todo: only if intersection
      this.isPainting = true;
      this.paintMode = true;
    } else if (evt.button == 2) {
      this.processIntersectionWithMinesweeperPlane((plane) => {
        plane.service.FlagCell(this.getCellIndexUnderMouse(plane.service));
      });

      // todo: only if intersection
      this.isPainting = true;
      this.paintMode = false;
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

    this.isPainting = false;
  }

  public handleKeyDown(evt: KeyboardEvent) {
    if (this.renderer.xr.isPresenting) {
      return;
    }

    if (evt.code === "KeyR") {
      this.service.Restart();
    } else if (evt.code === "Tab") {
      evt.preventDefault();
      if (!this.controls.isLocked) {
        this.controls.lock();
      } else {
        this.controls.unlock();
      }
    }

    this.keyboard.handleKeyDown(evt);
  }

  public handleKeyUp(evt: KeyboardEvent) {
    if (this.renderer.xr.isPresenting) {
      return;
    }

    this.keyboard.handleKeyUp(evt);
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
    } else if (this.controls.isLocked) {
      this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    } else {
      this.raycaster.setFromCamera(this.mousePositionNdc, this.camera);
    }

    if (!this.isDragging) {
      this.processRaycast();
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

    this.processIntersectionWithMinesweeperPlane((plane) => {
      const x = this.mousePositionOverPlane01.x;
      const y = this.mousePositionOverPlane01.y;
      plane.setNormalizedMousePositionXY(x, y);
    });

    // todo: only if has intersection
    if (this.magicMask !== null) {
      const { x, y } = this.mousePositionOverPlane01;
      this.magicMask.setNormalizedMousePositionXY(x, y);
    }

    this.deltaTime = this.clock.getDelta();
    const ms = this.clock.elapsedTime * 1000;

    // todo: performance problem, dont use CanvasTexture?
    this.imguiPlane.render(ms);
    this.imguiPlaneTemp.render(ms);

    if (!this.renderer.xr.isPresenting && this.standaloneGamepad !== null) {
      this.handleStandaloneGamepad(this.standaloneGamepad);
    } else if (this.controls.isLocked) {
      this.handleKeyboard();
    } else {
      this.velocity.set(0, 0, 0);
      this.angularVelocity.set(0, 0);
    }

    this.applyLocomotion();

    this.handleDrag();

    this.updateCrosshair();

    // todo: only if intersection
    if (this.isPainting && this.magicMask?.getMaskMode() === MaskMode.Texture) {
      const x = this.mousePositionOverPlane01.x;
      const y = 1 - this.mousePositionOverPlane01.y;
      if (this.paintMode) {
        this.magicMask?.paintAtNormalizedCoord(x, y);
      } else {
        this.magicMask?.eraseAtNormalizedCoord(x, y);
      }
    }
  }

  private handleStandaloneGamepad(standaloneGamepad: GamepadWrapper) {
    const gamepad = window.navigator.getGamepads()[standaloneGamepad.gamepad.index]!;

    // @ts-ignore
    standaloneGamepad._gamepad = gamepad;
    standaloneGamepad.update();

    const axis0 = standaloneGamepad.getAxisByIndex(0);
    const axis1 = standaloneGamepad.getAxisByIndex(1);
    const axis2 = standaloneGamepad.getAxisByIndex(2);
    const axis3 = standaloneGamepad.getAxisByIndex(3);

    const horizontal = Math.abs(axis0) > CONFIG.axisThreshold ? axis0 : 0;
    const vertical = Math.abs(axis1) > CONFIG.axisThreshold ? axis1 : 0;
    const yaw = Math.abs(axis2) > CONFIG.axisThreshold ? axis2 : 0;
    const pitch = Math.abs(axis3) > CONFIG.axisThreshold ? axis3 : 0;

    this.velocity.set(horizontal, 0, vertical);
    if (this.velocity.length() > 1) {
      this.velocity.normalize();
    }
    this.velocity.multiplyScalar(CONFIG.moveSpeed * this.deltaTime);

    this.angularVelocity.set(pitch, yaw);
    if (this.angularVelocity.length() > 1) {
      this.angularVelocity.normalize();
    }
    this.angularVelocity.multiplyScalar(CONFIG.lookSpeed * this.deltaTime);

    const triggerL = standaloneGamepad.getButtonValueByIndex(6);
    const triggerR = standaloneGamepad.getButtonValueByIndex(7);
    this.velocity.y = (-triggerL + triggerR) * CONFIG.moveSpeed * this.deltaTime;

    if (standaloneGamepad.getButtonDown(BUTTONS.STANDARD.RC_BOTTOM)) {
      this.processIntersectionWithImguiPlane((plane) => plane.setLeftMouseDown(true));

      this.processIntersectionWithMinesweeperPlane(this.revealCellOnPlane.bind(this));
    } else if (standaloneGamepad.getButtonUp(BUTTONS.STANDARD.RC_BOTTOM)) {
      this.processIntersectionWithImguiPlane((plane) => plane.setLeftMouseDown(false));
    }

    if (standaloneGamepad.getButtonDown(BUTTONS.STANDARD.RC_RIGHT)) {
      this.processIntersectionWithImguiPlane((plane) => plane.setRightMouseDown(true));

      this.processIntersectionWithMinesweeperPlane((plane) =>
        plane.service.FlagCell(this.getCellIndexUnderMouse(plane.service))
      );
    } else if (standaloneGamepad.getButtonUp(BUTTONS.STANDARD.RC_RIGHT)) {
      this.processIntersectionWithImguiPlane((plane) => plane.setRightMouseDown(false));
    }

    if (standaloneGamepad.getButtonDown(BUTTONS.STANDARD.CC_RIGHT)) {
      this.processIntersectionWithMinesweeperPlane((plane) => plane.service.Restart());
    }

    // todo: requires fix in package
    if (standaloneGamepad.getButtonUp(BUTTONS.STANDARD.RC_TOP)) {
      console.log("getButtonUp ONCE");
      this.vibrateAllControllers(0.5, 500);
    }
  }

  private get activeControllerIndex() {
    return this._activeControllerIndex;
  }

  private set activeControllerIndex(index: number) {
    this._activeControllerIndex = index;
    this.endDrag();
  }

  private processRaycast() {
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
  }

  private startDrag() {
    if (this.intersection !== null) {
      this.isDragging = true;

      this.dragParentObject = !this.renderer.xr.isPresenting
        ? this.camera
        : this.controllers[this.activeControllerIndex];

      this.dragStartPositionOffset = this.dragParentObject.worldToLocal(this.intersection.object.position.clone());
      this.dragStartRotationOffset
        .copy(this.dragParentObject.quaternion)
        .invert()
        .multiply(this.intersection.object.quaternion);
    }
  }

  private endDrag() {
    this.isDragging = false;
    this.dragParentObject = null;
  }

  private handleDrag() {
    if (this.intersection !== null && this.isDragging && this.dragParentObject !== null) {
      const position = this.dragParentObject.localToWorld(this.dragStartPositionOffset.clone());
      this.intersection.object.position.copy(position);

      const quaternion = this.dragParentObject.quaternion.clone().multiply(this.dragStartRotationOffset);
      this.intersection.object.quaternion.copy(quaternion);
    }
  }

  private handleKeyboard() {
    this.keyboard.update();

    this.velocity.set(this.keyboard.horizontal, 0, this.keyboard.vertical);
    if (this.velocity.length() > 1) {
      this.velocity.normalize();
    }
    this.velocity.multiplyScalar(CONFIG.moveSpeed * this.deltaTime);

    const dragKey = "KeyF";
    if (this.keyboard.getKeyDown(dragKey)) {
      this.startDrag();
    } else if (this.keyboard.getKeyUp(dragKey)) {
      this.endDrag();
    }
  }

  private applyLocomotion() {
    this.firstPersonLocomotion.simulateHumanoid = true;
    this.firstPersonLocomotion.moveForward(-1 * this.velocity.z);
    this.firstPersonLocomotion.moveRight(this.velocity.x);
    this.firstPersonLocomotion.moveUp(this.velocity.y);
    this.firstPersonLocomotion.rotate(this.angularVelocity.x, this.angularVelocity.y);
  }

  private updateCrosshair() {
    if (this.intersection !== null) {
      const normal = this.intersection.normal!;
      const worldNormal = new THREE.Vector3().copy(normal).applyQuaternion(this.intersection.object.quaternion);

      const origin = this.intersection.point.clone();
      origin.addScaledVector(worldNormal, 1e-3); // 1mm
      this.intersectionDebugObject.position.copy(origin);
      this.intersectionDebugObject.lookAt(origin.add(worldNormal));
    } else {
      const ray = this.raycaster.ray;
      const origin = ray.origin.clone();

      if (this.renderer.xr.isPresenting) {
        origin.addScaledVector(ray.direction, this.raycastDistance);
      } else {
        origin.addScaledVector(ray.direction, 0.2);
      }

      this.intersectionDebugObject.position.copy(origin);
      this.intersectionDebugObject.lookAt(origin.addScaledVector(ray.direction, -1));
    }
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

  private processIntersectionWithMinesweeperPlane(action: (arg: MinesweeperPlane) => void) {
    if (this.intersection !== null) {
      const minesweeperPlane = MinesweeperPlane.Cast(this.intersection.object);
      if (minesweeperPlane !== null) {
        action(minesweeperPlane);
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
    this.createMagicMask();

    this.intersectionDebugObject = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.5),
      new THREE.MeshBasicMaterial({ wireframe: false, side: THREE.FrontSide })
    );
    this.intersectionDebugObject.scale.setScalar(0.01);
    this.scene.add(this.intersectionDebugObject);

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
    this.interactivePlane = new MinesweeperPlane(this.service);
    this.interactivePlane.createMesh();
    this.interactivePlane.listen();

    const mesh = this.interactivePlane.sceneObject;
    mesh.position.set(0, 1.6, -1);
    mesh.layers.enable(RAYCAST_LAYER);
    this.scene.add(mesh);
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
    this.imguiPlane.setRenderSize(500, 500);
    this.imguiPlane.setDisplayArea(0, 0, 500, 500);

    this.imguiPlane.position.set(this.imguiPlane.width * 0.5, 1.6, -0.5);
    this.scene.add(this.imguiPlane.sceneObject);

    this.imguiPlaneTemp = new ImguiPlane();
    this.imguiPlaneTemp.createMesh();
    this.imguiPlaneTemp.setRenderSize(300, 300);
    this.imguiPlaneTemp.setDisplayArea(0, 0, 300, 300);

    this.imguiPlaneTemp.position.set(-0.5, 1.6, -0.5);
    this.scene.add(this.imguiPlaneTemp.sceneObject);
    this.imguiPlaneTemp.sceneObject.visible = this.renderImguiTemp;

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
  }

  private async createMagicMask() {
    const magicMask = new PlaneWithMagicMask();
    magicMask.createMesh();
    this.magicMask = magicMask;

    const mesh = magicMask.sceneObject;
    mesh.position.set(0, 1.6, -0.49);
    mesh.layers.enable(RAYCAST_LAYER);
    this.scene.add(mesh);

    magicMask.setWorldSize(0.5, 0.5);

    let configText = "";

    try {
      configText = await loadMagicMaskConfig("/magicMask.json");
      const data = JSON.parse(configText) as MagicMaskConfig;
      const entry = data.collection[data.selected.key];
      const texture0 = await this.textureLoader.loadAsync(entry[data.selected.a]);
      const texture1 = await this.textureLoader.loadAsync(entry[data.selected.b]);
      texture0.colorSpace = THREE.SRGBColorSpace;
      texture1.colorSpace = THREE.SRGBColorSpace;

      if (data.selected.blur === true) {
        const blur = new BlurImageEffect(this.renderer);
        const { downsampledTexture, blurredTexture } = blur.process(texture0);
        magicMask.setTexture0(blurredTexture);
      } else {
        magicMask.setTexture0(texture0);
      }

      magicMask.setTexture1(texture1);
      magicMask.setMaskMode(MaskMode.Texture);
      magicMask.setCircleRadius(0.1);
    } catch (e) {
      console.error(e);
      console.error("Failed to create magic mask");
      console.error(configText);
    }

    const p = new PlaneWithGrabPass();
    p.createMesh();
    p.sceneObject.position.set(0.25, 1.6, -0.48);
    p.sceneObject.scale.setScalar(0.5);
    p.sceneObject.layers.enable(RAYCAST_LAYER);
    this.scene.add(p.sceneObject);
  }

  private updateControllerRayVisibility() {
    this.controllers.forEach((controller) => {
      controller.children[0].visible = controller.userData.index === this.activeControllerIndex;
    });
  }

  private revealCellOnPlane(plane: MinesweeperPlane) {
    const service = plane.service;
    service.RevealCell(this.getCellIndexUnderMouse(service));

    if (service.State === MinesweeperState.Defeat) {
      this.vibrateAllControllers(1, 200);
    } else if (service.State === MinesweeperState.Win) {
      this.vibrateAllControllers(0.5, 500);
    }
  }

  private onSelectStart(evt: XRControllerEvent) {
    const controller = evt.target;
    const index = controller.userData.index;

    if (index !== this.activeControllerIndex) {
      this.activeControllerIndex = index;
      this.updateControllerRayVisibility();
    } else {
      if (this.processIntersectionWithMinesweeperPlane(this.revealCellOnPlane.bind(this))) {
        // processed successfully
      } else {
        this.processIntersectionWithImguiPlane((imguiPlane) => {
          imguiPlane.setMouseDown(0, true);
        });
      }
      // todo: only if intersection
      this.isPainting = true;
      this.paintMode = evt.data.handedness === "none" ? true : evt.data.handedness == "right";
    }
  }

  private onSelectEnd(evt: XRControllerEvent) {
    const controller = evt.target;
    const index = controller.userData.index;

    if (index === this.activeControllerIndex) {
      this.processIntersectionWithImguiPlane((imguiPlane) => {
        imguiPlane.setMouseDown(0, false);
      });
      // todo: only if intersection
      this.isPainting = false;
    }
  }

  private onSqueezeStart(evt: XRControllerEvent) {
    const controller = evt.target;
    const index = controller.userData.index;

    if (index !== this.activeControllerIndex) {
      this.activeControllerIndex = index;
      this.updateControllerRayVisibility();
    } else {
      this.startDrag();
      this.processIntersectionWithImguiPlane((imguiPlane) => {
        imguiPlane.setMouseDown(2, true);
      });
    }
  }

  private onSqueezeEnd(evt: XRControllerEvent) {
    const controller = evt.target;
    const index = controller.userData.index;

    if (index == this.activeControllerIndex) {
      this.endDrag();
      this.processIntersectionWithImguiPlane((imguiPlane) => {
        imguiPlane.setMouseDown(2, false);
      });
    }
  }

  private onSessionStart() {
    // set height position as eye view
    setTimeout(() => {
      const camera = this.renderer.xr.getCamera();
      // this.interactivePlane.sceneObject.position.setY(camera.position.y);
    }, 10);
  }

  private onSessionEnd() {
    // restore height position as it was before
    // but no effect, camera has same position as XR camera
    // this.interactivePlane.sceneObject.position.setY(this.camera.position.y);
  }

  private getCellIndexUnderMouse(service: MinesweeperService) {
    const x = Math.floor(this.mousePositionOverPlane01.x * service.Width);
    const y = Math.floor((1 - this.mousePositionOverPlane01.y) * service.Height);
    const index = y * service.Width + x;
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

    ImGui.BulletText(`THREE ${THREE.REVISION}`);
    ImGui.Text(`Drawcalls: ${this.renderer.info.render.calls}`);
    ImGui.Text(`Frame: ${this.renderer.info.render.frame}`);
    ImGui.Text(`Lines: ${this.renderer.info.render.lines}`);
    ImGui.Text(`Points: ${this.renderer.info.render.points}`);
    ImGui.Text(`Triangles: ${this.renderer.info.render.triangles}`);

    if (/* this.renderer.xr.isPresenting */ true) {
      const camera = this.activeCamera();
      ImGui.BulletText("XR");
      if (this.renderer.xr.isPresenting) {
        if (ImGui.Button("End session")) {
          this.renderer.xr.getSession()?.end();
        }
      }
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

    if (ImGui.Checkbox("renderImguiTemp", (_ = this.renderImguiTemp) => (this.renderImguiTemp = _))) {
      this.imguiPlaneTemp.sceneObject.visible = this.renderImguiTemp;
    }

    ImGui.End();

    this.drawImguiMinesweeperWindow(this.imguiMinesweeperProps, this.service);

    const color = ImGui.ColorConvertFloat4ToU32(new ImGui.ImVec4(1, 1, 1, 1));
    ImGui.GetForegroundDrawList().AddCircleFilled(io.MousePos, 5, color);
  }

  private drawImguiMinesweeperWindow(props: MinesweeperImGuiProps, service: MinesweeperService) {
    let windowFlags = 0;
    windowFlags |= ImGui.WindowFlags.AlwaysAutoResize;

    const open = ImGui.Begin("Minesweeper", null, windowFlags);
    if (!open) {
      return;
    }
    ImGui.SliderInt("Width", (_ = props.Width) => (props.Width = _), 2, 20);
    ImGui.SliderInt("Height", (_ = props.Height) => (props.Height = _), 2, 20);
    ImGui.SliderInt("Bomb count", (_ = props.BombCount) => (props.BombCount = _), 2, 20);

    ImGui.AlignTextToFramePadding();
    ImGui.Text("Seed");
    ImGui.SameLine();
    const spacing = ImGui.GetStyle().ItemInnerSpacing.x;
    ImGui.PushButtonRepeat(true);
    if (ImGui.ArrowButton("##left", ImGui.ImGuiDir.Left)) {
      props.Seed--;
    }
    ImGui.SameLine(0.0, spacing);
    if (ImGui.ArrowButton("##right", ImGui.ImGuiDir.Right)) {
      props.Seed++;
    }
    ImGui.PopButtonRepeat();
    ImGui.SameLine();
    ImGui.Text(`${props.Seed}`);

    if (ImGui.Button("Start")) {
      const { Width, Height, BombCount, Seed } = props;
      service.StartGame(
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
      props.Width = service.Width;
      props.Height = service.Height;
      props.BombCount = service.BombCount;
      props.Seed = service.Seed;
      service.Restart();
    }

    if (service.State === MinesweeperState.Defeat) {
      ImGui.Text("Defeat");
    } else if (service.State === MinesweeperState.Win) {
      ImGui.Text("Win");
    }

    ImGui.Dummy(new ImGui.ImVec2(0, 10));
    imguiMinesweeperGrid(service);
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

  private vibrateAllControllers(intensity01: number, durationMs: number) {
    this.controllers.forEach((controller) => vibrate(controller, intensity01, durationMs));

    const actuator = this.standaloneGamepad?.gamepad.vibrationActuator;
    actuator?.playEffect("dual-rumble", {
      startDelay: 0,
      duration: durationMs,
      weakMagnitude: intensity01,
      strongMagnitude: intensity01,
    });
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

  if (gamepad === undefined) {
    return;
  }

  const supportHaptic =
    "hapticActuators" in gamepad && gamepad.hapticActuators != null && gamepad.hapticActuators.length > 0;

  if (supportHaptic) {
    // @ts-ignore
    gamepad.hapticActuators[0].pulse(intensity01, durationMs);
  }
}

async function loadMagicMaskConfig(defaultUrl: string) {
  const urls = [];

  const params = new URLSearchParams(window.location.search);
  const customKey = "magicMask";
  if (params.has(customKey)) {
    const maybeEncodedUrl = params.get(customKey)!;
    if (maybeEncodedUrl.length > 0) {
      const url = decodeURIComponent(maybeEncodedUrl);
      urls.push(url);
    }
  }

  urls.push(defaultUrl);

  const loader = new THREE.FileLoader();

  for (let i = 0; i < urls.length; i++) {
    try {
      const data = await loader.loadAsync(urls[i]);
      const text = data as string;
      JSON.parse(text);
      return text;
    } catch {
      console.error(urls[i]);
    }
  }

  return "";
}
