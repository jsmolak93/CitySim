import { Position } from '../models/Position';
import { GridCell } from '../models/Grid';
import { Building } from '../models/Building';
import { ZoneType } from '../models/Zone';
import { ResourceStatus } from '../models/Resource';

export interface ICityGrid {
  getCell(x: number, y: number): GridCell;
  isValidPosition(x: number, y: number): boolean;
  placeBuilding(building: Building, x: number, y: number): boolean;
  removeBuilding(x: number, y: number): boolean;
  getBuildingsInRadius(center: Position, radius: number): Building[];
  getCellsInRadius(center: Position, radius: number): GridCell[];
  getWidth(): number;
  getHeight(): number;
  getEmptyCells(): GridCell[];
  getAllBuildings(): Building[];
  updateResourceStatus(x: number, y: number, resources: ResourceStatus): boolean;
  setRoad(x: number, y: number, hasRoad: boolean): boolean;
  setPowerLine(x: number, y: number, hasPowerLine: boolean): boolean;
  setZone(x: number, y: number, zoneType: ZoneType): boolean;
}

export class CityGrid implements ICityGrid {
  private grid: GridCell[][];
  private width: number;
  private height: number;

  constructor(width: number = 100, height: number = 100) {
    this.width = width;
    this.height = height;
    this.grid = this.initializeGrid();
  }

  private initializeGrid(): GridCell[][] {
    const grid: GridCell[][] = [];
    
    for (let x = 0; x < this.width; x++) {
      grid[x] = [];
      for (let y = 0; y < this.height; y++) {
        grid[x][y] = {
          position: { x, y },
          building: undefined,
          zone: ZoneType.UNZONED,
          hasRoad: false,
          hasPowerLine: false,
          resources: {
            hasPower: false,
            hasWater: false,
            powerCapacity: 0,
            waterCapacity: 0
          }
        };
      }
    }
    
    return grid;
  }

  getCell(x: number, y: number): GridCell {
    if (!this.isValidPosition(x, y)) {
      throw new Error(`Invalid grid position: (${x}, ${y})`);
    }
    return this.grid[x][y];
  }

  isValidPosition(x: number, y: number): boolean {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  placeBuilding(building: Building, x: number, y: number): boolean {
    if (!this.isValidPosition(x, y)) {
      return false;
    }

    const cell = this.grid[x][y];
    
    // Check if cell is already occupied
    if (cell.building) {
      return false;
    }

    // Update building position and place it
    building.position = { x, y };
    cell.building = building;
    
    return true;
  }

  removeBuilding(x: number, y: number): boolean {
    if (!this.isValidPosition(x, y)) {
      return false;
    }

    const cell = this.grid[x][y];
    
    if (!cell.building) {
      return false;
    }

    cell.building = undefined;
    return true;
  }

  getBuildingsInRadius(center: Position, radius: number): Building[] {
    const buildings: Building[] = [];
    const radiusSquared = radius * radius;

    for (let x = Math.max(0, center.x - radius); x <= Math.min(this.width - 1, center.x + radius); x++) {
      for (let y = Math.max(0, center.y - radius); y <= Math.min(this.height - 1, center.y + radius); y++) {
        const distanceSquared = (x - center.x) ** 2 + (y - center.y) ** 2;
        
        if (distanceSquared <= radiusSquared) {
          const cell = this.grid[x][y];
          if (cell.building) {
            buildings.push(cell.building);
          }
        }
      }
    }

    return buildings;
  }

  getCellsInRadius(center: Position, radius: number): GridCell[] {
    const cells: GridCell[] = [];
    const radiusSquared = radius * radius;

    for (let x = Math.max(0, center.x - radius); x <= Math.min(this.width - 1, center.x + radius); x++) {
      for (let y = Math.max(0, center.y - radius); y <= Math.min(this.height - 1, center.y + radius); y++) {
        const distanceSquared = (x - center.x) ** 2 + (y - center.y) ** 2;
        
        if (distanceSquared <= radiusSquared) {
          cells.push(this.grid[x][y]);
        }
      }
    }

    return cells;
  }

  getWidth(): number {
    return this.width;
  }

  getHeight(): number {
    return this.height;
  }

  setRoad(x: number, y: number, hasRoad: boolean): boolean {
    if (!this.isValidPosition(x, y)) {
      return false;
    }

    this.grid[x][y].hasRoad = hasRoad;
    return true;
  }

  setPowerLine(x: number, y: number, hasPowerLine: boolean): boolean {
    if (!this.isValidPosition(x, y)) {
      return false;
    }

    this.grid[x][y].hasPowerLine = hasPowerLine;
    return true;
  }

  setZone(x: number, y: number, zoneType: ZoneType): boolean {
    if (!this.isValidPosition(x, y)) {
      return false;
    }

    this.grid[x][y].zone = zoneType;
    return true;
  }

  updateResourceStatus(x: number, y: number, resources: ResourceStatus): boolean {
    if (!this.isValidPosition(x, y)) {
      return false;
    }

    this.grid[x][y].resources = { ...resources };
    return true;
  }

  getAllBuildings(): Building[] {
    const buildings: Building[] = [];
    
    for (let x = 0; x < this.width; x++) {
      for (let y = 0; y < this.height; y++) {
        const cell = this.grid[x][y];
        if (cell.building) {
          buildings.push(cell.building);
        }
      }
    }
    
    return buildings;
  }

  getEmptyCells(): GridCell[] {
    const emptyCells: GridCell[] = [];
    
    for (let x = 0; x < this.width; x++) {
      for (let y = 0; y < this.height; y++) {
        const cell = this.grid[x][y];
        if (!cell.building) {
          emptyCells.push(cell);
        }
      }
    }
    
    return emptyCells;
  }
}