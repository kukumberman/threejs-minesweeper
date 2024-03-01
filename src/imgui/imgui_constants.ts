// MouseEvent.button
// A number representing a given button:
// 0: Main button pressed, usually the left button or the un-initialized state
// 1: Auxiliary button pressed, usually the wheel button or the middle button (if present)
// 2: Secondary button pressed, usually the right button
// 3: Fourth button, typically the Browser Back button
// 4: Fifth button, typically the Browser Forward button
export const mouse_button_map: number[] = [0, 2, 1, 3, 4];

export const key_code_to_index: Record<string, number> = {
  NumpadEnter: 176,
};
