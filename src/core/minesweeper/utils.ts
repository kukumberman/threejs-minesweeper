import * as THREE from "three";

export const minesweeperHtmlColors = [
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

export const minesweeperColors = minesweeperHtmlColors.map((hexStr) => {
  const color = new THREE.Color(hexStr).convertLinearToSRGB();
  return color;
});
