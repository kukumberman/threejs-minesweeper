import * as THREE from "three";

export function getEulerRotation(quaternion: THREE.Quaternion, target: THREE.Euler) {
  // todo: avoid allocation

  const RIGHT = new THREE.Vector3(1, 0, 0);
  const UP = new THREE.Vector3(0, 1, 0);
  const FORWARD = new THREE.Vector3(0, 0, -1);

  const right = RIGHT.clone().applyQuaternion(quaternion);
  const up = UP.clone().applyQuaternion(quaternion);
  const forward = FORWARD.clone().applyQuaternion(quaternion);

  // Pitch is pointing above or below (+/-) horizon line
  const pitch = Math.asin(forward.y / forward.length());

  // Yaw is heading east (-) or west (+) rotation around y-axis.
  const yaw = Math.atan2(-right.z, right.x);

  // Roll is left (-) or right (+) rotation around local z-axis
  const roll = -Math.atan2(right.y, up.y);

  target.x = pitch;
  target.y = yaw;
  target.z = roll;

  return target;
}

const PRETTY_PRECISION = 2;

export function prettyVector3(vec3: THREE.Vector3) {
  const x = vec3.x;
  const y = vec3.y;
  const z = vec3.z;

  const xx = x.toFixed(PRETTY_PRECISION);
  const yy = y.toFixed(PRETTY_PRECISION);
  const zz = z.toFixed(PRETTY_PRECISION);

  return `(${xx}, ${yy}, ${zz})`;
}

export function prettyEuler(euler: THREE.Euler) {
  let x = euler.x;
  let y = euler.y;
  let z = euler.z;

  x = x * THREE.MathUtils.RAD2DEG;
  y = y * THREE.MathUtils.RAD2DEG;
  z = z * THREE.MathUtils.RAD2DEG;

  const xx = x.toFixed(PRETTY_PRECISION);
  const yy = y.toFixed(PRETTY_PRECISION);
  const zz = z.toFixed(PRETTY_PRECISION);

  return `(${xx}, ${yy}, ${zz})`;
}
