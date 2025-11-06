import { Position } from '../models/Position';
import { Building, BuildingType, BuildingFactory } from '../models/Building';
import { ICityGrid } from '../core/CityGrid';
import { IEventSystem } from '../core/EventSystem';
import { IMoneySystem } from './MoneyService';
import { ExpenseCategory } from '../models/GameState';

export interface IBuildingSystem {
  placeBuilding(type: BuildingType, position: Position): PlacementResult;
  removeBuilding(position: Position): boolean;
  getBuildingsInRadius(center: Position, radius: number): Building[];
  updateAllBuildings(deltaTime: number): void;
  canPlaceBuilding(type: BuildingType, position: Position): ValidationResult;
  getAvailablePlacementLocations(type: BuildingType): Position[];
  getCurrentBudget(): number;
  setBudget(amount: number): void;
  addFunds(amount: number): void;
  getAllBuildings(): Building[];
}

export interface PlacementResult {
  success: boolean;
  building?: Building;
  error?: string;
  costDeducted?: number;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export class BuildingService implements IBuildingSystem {
  private cityGrid: ICityGrid;
  private eventSystem: IEventSystem;
  private buildings: Map<string, Building>;
  private moneySystem: IMoneySystem;

  constructor(cityGrid: ICityGrid, eventSystem: IEventSystem, moneySystem: IMoneySystem) {
    this.cityGrid = cityGrid;
    this.eventSystem = eventSystem;
    this.buildings = new Map();
    this.moneySystem = moneySystem;
  }

  placeBuilding(type: BuildingType, position: Position): PlacementResult {
    // Validate placement
    const validation = this.canPlaceBuilding(type, position);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.error
      };
    }

    // Check budget
    const config = BuildingFactory.getBuildingConfig(type);
    if (!config) {
      return {
        success: false,
        error: `Unknown building type: ${type}`
      };
    }

    if (!this.moneySystem.canAfford(config.cost)) {
      return {
        success: false,
        error: `Insufficient funds. Required: $${config.cost}, Available: $${this.moneySystem.getCurrentBudget()}`
      };
    }

    try {
      // Create and place building
      const building = BuildingFactory.createBuilding(type, position);

      const placed = this.cityGrid.placeBuilding(building, position.x, position.y);
      if (!placed) {
        return {
          success: false,
          error: 'Failed to place building on grid'
        };
      }

      // Deduct cost and track building
      this.moneySystem.addExpense(config.cost, ExpenseCategory.CONSTRUCTION, `Built ${type} building`);
      this.buildings.set(building.id, building);

      // Emit placement event
      this.eventSystem.emit({
        type: 'building_placed',
        data: {
          building,
          position,
          costDeducted: config.cost
        },
        timestamp: Date.now()
      });

      return {
        success: true,
        building,
        costDeducted: config.cost
      };

    } catch (error) {
      return {
        success: false,
        error: `Placement failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  removeBuilding(position: Position): boolean {
    try {
      const cell = this.cityGrid.getCell(position.x, position.y);

      if (!cell.building) {
        return false;
      }

      const building = cell.building;

      // Remove from grid
      const removed = this.cityGrid.removeBuilding(position.x, position.y);
      if (!removed) {
        return false;
      }

      // Remove from tracking
      this.buildings.delete(building.id);

      // Emit removal event
      this.eventSystem.emit({
        type: 'building_removed',
        data: {
          building,
          position
        },
        timestamp: Date.now()
      });

      return true;

    } catch (error) {
      console.error('Failed to remove building:', error);
      return false;
    }
  }

  getBuildingsInRadius(center: Position, radius: number): Building[] {
    return this.cityGrid.getBuildingsInRadius(center, radius);
  }

  updateAllBuildings(deltaTime: number): void {
    for (const building of this.buildings.values()) {
      building.update(deltaTime);
    }

    // Emit update event
    this.eventSystem.emit({
      type: 'buildings_updated',
      data: {
        deltaTime,
        buildingCount: this.buildings.size
      },
      timestamp: Date.now()
    });
  }

  canPlaceBuilding(type: BuildingType, position: Position): ValidationResult {
    // Check if position is valid
    if (!this.cityGrid.isValidPosition(position.x, position.y)) {
      return {
        valid: false,
        error: `Invalid position: (${position.x}, ${position.y}) is outside grid bounds`
      };
    }

    // Check if cell is occupied
    try {
      const cell = this.cityGrid.getCell(position.x, position.y);
      if (cell.building) {
        return {
          valid: false,
          error: `Position (${position.x}, ${position.y}) is already occupied by a ${cell.building.type} building`
        };
      }
    } catch (error) {
      return {
        valid: false,
        error: `Failed to check cell: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }

    // Check if building type is valid
    const config = BuildingFactory.getBuildingConfig(type);
    if (!config) {
      return {
        valid: false,
        error: `Unknown building type: ${type}`
      };
    }

    return { valid: true };
  }

  getAvailablePlacementLocations(type: BuildingType): Position[] {
    const availablePositions: Position[] = [];

    // Check budget first
    if (!BuildingFactory.canAffordBuilding(type, this.moneySystem.getCurrentBudget())) {
      return availablePositions; // Return empty array if can't afford
    }

    // Get all empty cells
    const emptyCells = this.cityGrid.getEmptyCells();

    for (const cell of emptyCells) {
      const validation = this.canPlaceBuilding(type, cell.position);
      if (validation.valid) {
        availablePositions.push(cell.position);
      }
    }

    return availablePositions;
  }

  getCurrentBudget(): number {
    return this.moneySystem.getCurrentBudget();
  }

  setBudget(amount: number): void {
    this.moneySystem.setBudget(amount);
  }

  addFunds(amount: number): void {
    const currentBudget = this.moneySystem.getCurrentBudget();
    this.moneySystem.setBudget(currentBudget + amount);
  }

  getAllBuildings(): Building[] {
    return Array.from(this.buildings.values());
  }

  getBuildingById(id: string): Building | undefined {
    return this.buildings.get(id);
  }

  getBuildingAt(position: Position): Building | undefined {
    try {
      const cell = this.cityGrid.getCell(position.x, position.y);
      return cell.building;
    } catch (error) {
      return undefined;
    }
  }
}