import IMinesweeperService from "./IMinesweeperService";
import { MinesweeperCell, MinesweeperGameSettings } from "./types";
import { MinesweeperState } from "./enums";
import Grid2D from "../Grid2D";
import Random from "../Random";

const EVENT_CHANGED = "EVENT_CHANGED";

export default class MinesweeperService implements IMinesweeperService {
  private readonly eventEmitter: EventTarget;

  private readonly cells: MinesweeperCell[] = [];

  private state: MinesweeperState;
  private settings!: MinesweeperGameSettings;
  private seed!: number;
  private grid!: Grid2D;
  private random!: Random;

  constructor() {
    this.eventEmitter = new EventTarget();
    this.state = MinesweeperState.None;
  }

  public get Seed() {
    return this.seed;
  }

  public get CellCount() {
    return this.cells.length;
  }

  public get BombCount() {
    return this.settings.BombCount;
  }

  public get Width() {
    return this.settings.Width;
  }

  public get Height() {
    return this.settings.Height;
  }

  public get State() {
    return this.state;
  }

  public CellAt(index: number) {
    return this.cells[index];
  }

  public Dispose(): void {
    //
  }

  public StartGame(settings: MinesweeperGameSettings, seed: number) {
    this.settings = settings;
    this.seed = seed;
    this.random = new Random(this.seed);
    this.state = MinesweeperState.Playing;
    this.grid = new Grid2D(this.Width, this.Height);

    this.FillEmptyCells();
    this.FillRandomBombs();

    this.DispatchStateChangedEvent();
  }

  public Restart() {
    this.StartGame(this.settings, this.seed);
  }

  public RevealCell(index: number) {
    if (this.State !== MinesweeperState.Playing) {
      return;
    }

    const cell = this.CellAt(index);

    if (cell.IsFlag) {
      return;
    }

    cell.IsRevealed = true;

    if (cell.IsBomb) {
      this.state = MinesweeperState.Defeat;
      this.RevealBombs();
      this.DispatchStateChangedEvent();
      return;
    } else if (cell.BombNeighborCount === 0) {
      this.FloodFill(cell);
    }

    this.CheckIfWin();

    this.DispatchStateChangedEvent();
  }

  public FlagCell(index: number) {
    if (this.state !== MinesweeperState.Playing) {
      return;
    }

    const cell = this.CellAt(index);

    if (!cell.IsRevealed) {
      cell.IsFlag = !cell.IsFlag;
    }

    this.CheckIfWin();

    this.DispatchStateChangedEvent();
  }

  private FloodFill(cell: MinesweeperCell) {
    const grid = this.grid;

    const visited = new Set<number>();
    const queue: number[] = [];
    queue.push(grid.ConvertTo1D(cell.X, cell.Y));

    const indexes: number[] = [];

    while (queue.length > 0) {
      const cellIndex = queue.shift()!;
      if (visited.has(cellIndex)) {
        continue;
      }
      visited.add(cellIndex);
      const nextCell = this.CellAt(cellIndex);
      if (nextCell.BombNeighborCount === 0) {
        grid.GetNeighboursNonAlloc(nextCell.X, nextCell.Y, indexes);
      }
      for (const index of indexes) {
        const neighborCell = this.CellAt(index);
        queue.push(neighborCell.Index);
        neighborCell.IsRevealed = true;
        neighborCell.IsFlag = false;
      }
      indexes.length = 0;
    }
  }

  private RevealBombs() {
    for (let i = 0, length = this.CellCount; i < length; i++) {
      const cell = this.CellAt(i);

      if (cell.IsBomb && !cell.IsFlag) {
        cell.IsRevealed = true;
      }
    }
  }

  private CheckIfWin() {
    if (this.IsAboutToWin()) {
      this.state = MinesweeperState.Win;
    }
  }

  private IsAboutToWin(): boolean {
    const length = this.CellCount;

    let revealedCount = 0;

    let bombFlagCount = 0;
    let totalFlagCount = 0;

    for (let i = 0; i < length; i++) {
      const cell = this.CellAt(i);

      if (cell.IsRevealed && !cell.IsBomb) {
        revealedCount += 1;
      } else if (!cell.IsRevealed && cell.IsBomb && cell.IsFlag) {
        bombFlagCount += 1;
      }

      if (cell.IsFlag) {
        totalFlagCount += 1;
      }
    }

    if (length - revealedCount === this.BombCount) {
      return true;
    }

    if (bombFlagCount === this.BombCount && totalFlagCount === this.BombCount) {
      return true;
    }

    return length === revealedCount + bombFlagCount;
  }

  public AddListener(callback: () => void) {
    this.eventEmitter.addEventListener(EVENT_CHANGED, callback);
  }

  public RemoveListener(callback: () => void) {
    this.eventEmitter.removeEventListener(EVENT_CHANGED, callback);
  }

  private DispatchStateChangedEvent() {
    this.eventEmitter.dispatchEvent(new Event(EVENT_CHANGED));
  }

  private FillEmptyCells() {
    const total = this.Width * this.Height;

    this.cells.length = 0;

    for (let i = 0; i < total; i++) {
      const { x, y } = this.grid.ConvertTo2D(i);

      const cell: MinesweeperCell = {
        Index: i,
        X: x,
        Y: y,
        BombNeighborCount: 0,
        IsBomb: false,
        IsFlag: false,
        IsRevealed: false,
      };

      this.cells.push(cell);
    }
  }

  private FillRandomBombs() {
    Random.shuffle(this.cells, this.random);

    for (let i = 0; i < this.BombCount; i++) {
      this.cells[i].IsBomb = true;
    }

    this.cells.sort(MinesweeperService.CellComparisonByIndex);

    const indexes = [] as number[];

    for (let i = 0; i < this.cells.length; i++) {
      indexes.length = 0;
      const cell = this.cells[i];
      this.grid.GetNeighboursNonAlloc(cell.X, cell.Y, indexes);

      for (let j = 0; j < indexes.length; j++) {
        const idx = indexes[j];
        if (this.cells[idx].IsBomb) {
          cell.BombNeighborCount += 1;
        }
      }
    }
  }

  private static CellComparisonByIndex(lhs: MinesweeperCell, rhs: MinesweeperCell) {
    return lhs.Index - rhs.Index;
  }
}
