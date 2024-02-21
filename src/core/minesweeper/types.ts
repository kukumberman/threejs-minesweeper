export type MinesweeperGameSettings = {
  Width: number;
  Height: number;
  BombCount: number;
};

export type MinesweeperStage = {
  Name: string;
  Settings: MinesweeperGameSettings;
};

export type MinesweeperCell = {
  Index: number;
  X: number;
  Y: number;
  BombNeighborCount: number;
  IsBomb: boolean;
  IsFlag: boolean;
  IsRevealed: boolean;
};
