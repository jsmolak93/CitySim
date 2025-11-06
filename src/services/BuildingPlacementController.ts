import { Position } from '../models/Position';
import { BuildingType, BuildingFactory } from '../models/Building';
import { IBuildingSystem, PlacementResult, ValidationResult } from './BuildingService';
import { IGameInterface, MessageType } from '../ui/GameInterface';
import { IMapRenderer } from '../ui/MapRenderer';

export interface IBuildingPlacementController {
  selectBuildingType(buildingType: BuildingType): void;
  attemptPlacement(position: Position): PlacementResult;
  validatePlacement(buildingType: BuildingType, position: Position): ValidationResult;
  getAvailablePlacements(buildingType: BuildingType): Position[];
  clearSelection(): void;
  getCurrentSelection(): BuildingType | undefined;
}

export class BuildingPlacementController implements IBuildingPlacementController {
  private buildingSystem: IBuildingSystem;
  private gameInterface: IGameInterface;
  private mapRenderer: IMapRenderer;
  private selectedBuildingType?: BuildingType;

  constructor(
    buildingSystem: IBuildingSystem,
    gameInterface: IGameInterface,
    mapRenderer: IMapRenderer
  ) {
    this.buildingSystem = buildingSystem;
    this.gameInterface = gameInterface;
    this.mapRenderer = mapRenderer;
  }

  selectBuildingType(buildingType: BuildingType): void {
    // Validate building type exists
    const config = BuildingFactory.getBuildingConfig(buildingType);
    if (!config) {
      this.gameInterface.showMessage(
        `Invalid building type: ${buildingType}`,
        MessageType.ERROR
      );
      return;
    }

    // Check if player can afford this building type
    const currentBudget = this.buildingSystem.getCurrentBudget();
    if (!BuildingFactory.canAffordBuilding(buildingType, currentBudget)) {
      this.gameInterface.showMessage(
        `Insufficient funds for ${buildingType}. Required: $${config.cost}, Available: $${currentBudget}`,
        MessageType.ERROR
      );
      return;
    }

    this.selectedBuildingType = buildingType;

    // Get and display available placement locations
    const availableLocations = this.getAvailablePlacements(buildingType);
    
    if (availableLocations.length === 0) {
      this.gameInterface.showMessage(
        `No available locations for ${buildingType}. The map may be full or you need more funds.`,
        MessageType.WARNING
      );
      this.selectedBuildingType = undefined;
      return;
    }

    // Show visual feedback
    this.mapRenderer.showAvailablePlacements(availableLocations, buildingType);
    
    this.gameInterface.showMessage(
      `${buildingType} selected. ${availableLocations.length} locations available. Cost: $${config.cost}`,
      MessageType.INFO
    );
  }

  attemptPlacement(position: Position): PlacementResult {
    if (!this.selectedBuildingType) {
      return {
        success: false,
        error: 'No building type selected. Please select a building type first.'
      };
    }

    // Validate the placement first
    const validation = this.validatePlacement(this.selectedBuildingType, position);
    if (!validation.valid) {
      this.gameInterface.showMessage(validation.error || 'Invalid placement', MessageType.ERROR);
      return {
        success: false,
        error: validation.error
      };
    }

    // Attempt to place the building
    const result = this.buildingSystem.placeBuilding(this.selectedBuildingType, position);

    if (result.success) {
      this.gameInterface.showMessage(
        `${this.selectedBuildingType} placed successfully at (${position.x}, ${position.y})! Cost: $${result.costDeducted}`,
        MessageType.SUCCESS
      );

      // Update available placements display
      this.refreshAvailablePlacements();
    } else {
      this.gameInterface.showMessage(
        `Placement failed: ${result.error}`,
        MessageType.ERROR
      );
    }

    return result;
  }

  validatePlacement(buildingType: BuildingType, position: Position): ValidationResult {
    // Use the building system's validation
    const systemValidation = this.buildingSystem.canPlaceBuilding(buildingType, position);
    
    if (!systemValidation.valid) {
      return systemValidation;
    }

    // Additional validation for budget
    const config = BuildingFactory.getBuildingConfig(buildingType);
    if (!config) {
      return {
        valid: false,
        error: `Unknown building type: ${buildingType}`
      };
    }

    const currentBudget = this.buildingSystem.getCurrentBudget();
    if (currentBudget < config.cost) {
      return {
        valid: false,
        error: `Insufficient funds. Required: $${config.cost}, Available: $${currentBudget}`
      };
    }

    return { valid: true };
  }

  getAvailablePlacements(buildingType: BuildingType): Position[] {
    return this.buildingSystem.getAvailablePlacementLocations(buildingType);
  }

  clearSelection(): void {
    this.selectedBuildingType = undefined;
    this.mapRenderer.hideAvailablePlacements();
    this.gameInterface.showMessage('Building selection cleared.', MessageType.INFO);
  }

  getCurrentSelection(): BuildingType | undefined {
    return this.selectedBuildingType;
  }

  private refreshAvailablePlacements(): void {
    if (this.selectedBuildingType) {
      const availableLocations = this.getAvailablePlacements(this.selectedBuildingType);
      
      if (availableLocations.length === 0) {
        // No more available locations, clear selection
        this.gameInterface.showMessage(
          `No more available locations for ${this.selectedBuildingType}.`,
          MessageType.WARNING
        );
        this.clearSelection();
      } else {
        // Update the display with new available locations
        this.mapRenderer.showAvailablePlacements(availableLocations, this.selectedBuildingType);
      }
    }
  }

  // Utility methods for UI integration
  getBuildingCost(buildingType: BuildingType): number {
    const config = BuildingFactory.getBuildingConfig(buildingType);
    return config ? config.cost : 0;
  }

  canAffordBuilding(buildingType: BuildingType): boolean {
    const currentBudget = this.buildingSystem.getCurrentBudget();
    return BuildingFactory.canAffordBuilding(buildingType, currentBudget);
  }

  getAllBuildingTypes(): BuildingType[] {
    return BuildingFactory.getAllBuildingTypes();
  }

  getAffordableBuildingTypes(): BuildingType[] {
    const currentBudget = this.buildingSystem.getCurrentBudget();
    return this.getAllBuildingTypes().filter(type => 
      BuildingFactory.canAffordBuilding(type, currentBudget)
    );
  }
}