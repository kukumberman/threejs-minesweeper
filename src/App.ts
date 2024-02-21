import * as THREE from "three";
import { VRButton } from "three/addons/webxr/VRButton.js";
import { XRControllerModelFactory } from "three/examples/jsm/Addons.js";
import skybox from "/Sky_Anime_03_Day_a.png";

const vertexShader = `
varying vec2 v_uv;

void main() {
  v_uv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = `
varying vec2 v_uv;

uniform vec2 u_mousePosition01;
uniform vec2 u_gridSize;
uniform sampler2D u_runtimeTexture;

void main() {
  vec2 uv = v_uv * u_gridSize;
  vec2 uvFrac = fract(uv);
  vec2 uvFloor = floor(uv);

  vec2 mousePositionInGrid = u_mousePosition01 * u_gridSize;
  mousePositionInGrid = floor(mousePositionInGrid);
  vec2 gridMin = step(mousePositionInGrid, uvFloor);
  vec2 gridMax = step(uvFloor, mousePositionInGrid);
  float value = gridMin.x * gridMin.y * gridMax.x * gridMax.y;

  vec3 color = vec3(uvFrac.x, uvFrac.y, value);

  gl_FragColor = vec4(color, 1.0);
  // gl_FragColor = texture2D(u_runtimeTexture, v_uv);
}
`;

type XRControllerEvent = {
  type: string;
  target: THREE.XRTargetRaySpace;
  data: XRInputSource;
};

export default class App {
  private renderer!: THREE.WebGLRenderer;
  private camera!: THREE.PerspectiveCamera;
  private scene!: THREE.Scene;
  private clock!: THREE.Clock;

  private readonly mousePosition = new THREE.Vector2(0, 0);
  private readonly mousePositionNdc = new THREE.Vector2(0, 0);
  private readonly tempMatrix = new THREE.Matrix4();
  private readonly raycaster = new THREE.Raycaster();

  private readonly controllers: THREE.XRTargetRaySpace[] = [];
  private activeControllerIndex: number = 0;
  private interactivePlane!: THREE.Mesh;
  private readonly mousePositionOverPlane01 = new THREE.Vector2(0, 0);

  public get canvas() {
    return this.renderer.domElement;
  }

  public create(width: number, height: number, pixelRatio: number = 1) {
    this.clock = new THREE.Clock(false);

    this.renderer = new THREE.WebGLRenderer();
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType("local-floor");

    this.camera = new THREE.PerspectiveCamera(90, width / height, 0.01, 100);
    this.camera.layers.enable(0);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x101010);

    this.setupScene();

    this.setMousePosition(0, 0);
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
    //
  }

  public handleMouseUp(evt: MouseEvent) {
    //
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
    const texture = new THREE.TextureLoader().load(skybox);

    const geometry = new THREE.SphereGeometry(50, 60, 40);
    geometry.scale(-1, 1, 1);

    const material = new THREE.MeshBasicMaterial({
      map: texture,
    });

    const mesh = new THREE.Mesh(geometry, material);
    this.scene.add(mesh);
  }

  private createPlane() {
    const settings = {
      width: 9,
      height: 9,
    };

    const dataTexture = this.createTexture(settings.width, settings.height);

    const planeMaterial = new THREE.ShaderMaterial({
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      uniforms: {
        u_mousePosition01: {
          value: [0, 0],
        },
        u_gridSize: {
          value: [settings.width, settings.height],
        },
        u_runtimeTexture: {
          value: dataTexture,
        },
      },
    });

    this.interactivePlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), planeMaterial);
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
      const color = (i / size) * 255;
      data[stride] = 0;
      data[stride + 1] = color;
      data[stride + 2] = 0;
      data[stride + 3] = 255;
    }

    data.set([0, 255, 0, 255], 0);
    data.set([0, 0, 255, 255], 4);

    return texture;
  }

  private updateControllerRayVisibility() {
    this.controllers.forEach((controller) => {
      controller.children[0].visible = controller.userData.index === this.activeControllerIndex;
    });
  }

  private onSelectStart(evt: XRControllerEvent) {
    //
  }

  private onSelectEnd(evt: XRControllerEvent) {
    //
  }

  private onSqueezeStart(evt: XRControllerEvent) {
    const index = evt.target.userData.index;

    if (index !== this.activeControllerIndex) {
      this.activeControllerIndex = index;
      this.updateControllerRayVisibility();
    }
  }

  private onSqueezeEnd(evt: XRControllerEvent) {
    //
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
