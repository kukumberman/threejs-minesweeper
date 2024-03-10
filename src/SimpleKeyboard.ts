import * as THREE from "three";

// todo:
// - defineAxis
// - getAxis

export type KeyboardMapping = {
  up: string;
  down: string;
  left: string;
  right: string;
};

type KeyStates = {
  [key: string]: boolean | undefined;
};

export class SimpleKeyboard {
  private movementDirection = new THREE.Vector2(0, 0);

  private mapping: KeyboardMapping;

  private keysPrev: KeyStates = {};
  private keys: KeyStates = {};
  private keysDown: KeyStates = {};
  private keysUp: KeyStates = {};

  constructor() {
    this.mapping = {
      up: "KeyW",
      down: "KeyS",
      left: "KeyA",
      right: "KeyD",
    };

    for (const key in this.mapping) {
      this.keys[key] = false;
    }
  }

  public get horizontal() {
    return this.movementDirection.x;
  }

  public get vertical() {
    return this.movementDirection.y;
  }

  public reset() {
    this.movementDirection.set(0, 0);

    this.resetKeys(this.keysPrev);
    this.resetKeys(this.keys);
    this.resetKeys(this.keysDown);
    this.resetKeys(this.keysUp);
  }

  public handleKeyDown(evt: KeyboardEvent) {
    if (evt.repeat) {
      return;
    }

    this.keys[evt.code] = true;
    this.ensureKeyExists(this.keysDown, evt.code);
    this.ensureKeyExists(this.keysUp, evt.code);
  }

  public handleKeyUp(evt: KeyboardEvent) {
    if (evt.repeat) {
      return;
    }

    this.keys[evt.code] = false;
  }

  public getKey(code: string) {
    this.ensureKeyExists(this.keys, code);
    return this.keys[code] === true;
  }

  public getKeyDown(code: string) {
    this.ensureKeyExists(this.keysDown, code);
    return this.keysDown[code] === true;
  }

  public getKeyUp(code: string) {
    this.ensureKeyExists(this.keysUp, code);
    return this.keysUp[code] === true;
  }

  public update() {
    this.updateState();
    this.updateMovement();
  }

  private updateState() {
    for (const key in this.keys) {
      this.ensureKeyExists(this.keysPrev, key);

      if (this.keys[key] === true && this.keysPrev[key] === false) {
        this.keysDown[key] = true;
      } else if (this.keys[key] === false && this.keysPrev[key] === true) {
        this.keysUp[key] = true;
      } else {
        this.keysDown[key] = false;
        this.keysUp[key] = false;
      }

      this.keysPrev[key] = this.keys[key];
    }
  }

  private updateMovement() {
    this.movementDirection.x = (this.getKey(this.mapping.left) ? -1 : 0) + (this.getKey(this.mapping.right) ? 1 : 0);
    this.movementDirection.y = (this.getKey(this.mapping.up) ? -1 : 0) + (this.getKey(this.mapping.down) ? 1 : 0);
  }

  private ensureKeyExists(keys: KeyStates, code: string) {
    if (keys[code] === undefined) {
      keys[code] = false;
    }
  }

  private resetKeys(keys: KeyStates) {
    for (const key in keys) {
      keys[key] = false;
    }
  }
}
