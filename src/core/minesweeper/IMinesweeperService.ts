import { MinesweeperState } from "./enums";
import { MinesweeperCell, MinesweeperGameSettings } from "./types";

export default interface IMinesweeperService {
  CellAt(index: number): MinesweeperCell;
  get Seed(): number;
  get CellCount(): number;
  get BombCount(): number;
  get Width(): number;
  get Height(): number;
  get State(): MinesweeperState;
  Dispose(): void;
  StartGame(settings: MinesweeperGameSettings, seed: number): void;
  Restart(): void;
  RevealCell(index: number): void;
  FlagCell(index: number): void;
}
