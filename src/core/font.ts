// https://github.com/hughsk/font-atlas

const defaultChars = [32, 126];

export type Options = {
  font: string;
  chars?: string | number[] | string[];
  shape: number | number[];
  step: number | number[];
  debug: boolean;
};

function charArray(start: number, end: number) {
  const newchars = [];

  for (let i = start, j = 0; i <= end; i++) {
    newchars[j++] = String.fromCharCode(i);
  }

  return newchars;
}

export function generateFontAtlas(options: Options) {
  const canvas = document.createElement("canvas");
  const shape = typeof options.shape === "number" ? [options.shape, options.shape] : options.shape;
  const step = typeof options.step === "number" ? [options.step, options.step] : options.step;
  let chars = [] as string[];

  if (typeof options.chars === "undefined") {
    chars = charArray(defaultChars[0], defaultChars[1]);
  } else if (!Array.isArray(options.chars)) {
    chars = String(options.chars).split("");
  } else if (
    options.chars.length === 2 &&
    typeof options.chars[0] === "number" &&
    typeof options.chars[1] === "number"
  ) {
    chars = charArray(options.chars[0], options.chars[1]);
  } else {
    chars = options.chars as string[];
  }

  canvas.width = shape[0];
  canvas.height = shape[1];

  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;

  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.font = options.font;
  ctx.textAlign = "left";
  ctx.textBaseline = "hanging";
  ctx.fillStyle = "#fff";

  // https://docs.unity3d.com/ScriptReference/CharacterInfo.html
  const characterInfo = [];

  let x = step[0] / 2;
  let y = step[1] / 2;

  for (let i = 0; i < chars.length; i++) {
    const character = chars[i];
    ctx.fillText(character, x, y);

    const metrics = ctx.measureText(character);
    const width = metrics.width;
    const height = metrics.actualBoundingBoxDescent - metrics.actualBoundingBoxAscent;

    const left = x / shape[0];
    const right = (x + width) / shape[0];
    const top = 1 - (y + height) / shape[1];
    const bottom = 1 - y / shape[1];

    const uvBottomLeft = [left, bottom];
    const uvBottomRight = [right, bottom];
    const uvTopRight = [right, top];
    const uvTopLeft = [left, top];

    if (options.debug === true) {
      ctx.strokeStyle = "red";
      ctx.strokeRect(x, y, width, height);
    }

    characterInfo.push({
      index: i,
      x,
      y,
      character,
      width,
      height,
      uvBottomLeft,
      uvBottomRight,
      uvTopRight,
      uvTopLeft,
    });

    if ((x += step[0]) > shape[0] - step[0] / 2) {
      (x = step[0] / 2), (y += step[1]);
    }
  }

  if (options.debug) {
    console.log(characterInfo);
    document.body.appendChild(canvas);
  }

  return {
    characterInfo,
    canvas,
  };
}
