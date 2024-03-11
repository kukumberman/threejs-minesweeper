export interface Vector2Like {
  x: number;
  y: number;
}

export interface Vector4Like {
  x: number;
  y: number;
  z: number;
  w: number;
}

export enum SizeMode {
  Auto = 0,
  Cover = 1,
  Contain = 2,
}

//! https://stackoverflow.com/questions/21961839/simulation-background-size-cover-in-canvas#answer-60066003
export function calculateBackgroundSize(
  imageSize: Vector2Like,
  screenSize: Vector2Like,
  type: SizeMode,
  result: Vector4Like
) {
  if (type == SizeMode.Auto) {
    type = imageSize.x > imageSize.y ? SizeMode.Cover : SizeMode.Contain;
  }

  const imageRatio = imageSize.y / imageSize.x;
  const screenRatio = screenSize.y / screenSize.x;

  if ((imageRatio < screenRatio && type == SizeMode.Contain) || (imageRatio > screenRatio && type == SizeMode.Cover)) {
    const h = screenSize.x * imageRatio;

    result.x = 0;
    result.y = (screenSize.y - h) / 2;
    result.z = screenSize.x;
    result.w = h;
  }

  if ((imageRatio > screenRatio && type == SizeMode.Contain) || (imageRatio < screenRatio && type == SizeMode.Cover)) {
    const w = (screenSize.x * screenRatio) / imageRatio;

    result.x = (screenSize.x - w) / 2;
    result.y = 0;
    result.z = w;
    result.w = screenSize.y;
  }
}
