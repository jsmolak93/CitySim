import { CityGrid } from '../core/CityGrid';
import { EventSystem } from '../core/EventSystem';
import { BuildingService } from '../services/BuildingService';
import { ResourceSystem } from '../services/ResourceService';
import { BuildingPlacementController } from '../services/BuildingPlacementController';
import { GameInterface } from '../ui/GameInterface';
import { MapRenderer } from '../ui/MapRenderer';
import { BuildingType } from '../models/Building';
import { Position } from '../models/Position';
import { MoneyService } from '../services/MoneyService';

/**
 * Example demonstrating the complete building placement system
 * This shows how all components work together to provide:
 * 1. Building placement logic with grid validation
 * 2. Cost deduction and error handling for invalid placements  
 * 3. Visual feedback for available placement locations
 */
export class BuildingPlacementExample {
  private cityGrid: CityGrid;
  private eventSystem: EventSystem;
  private buildingService: BuildingService;
  private resourceSystem: ResourceSystem;
  private placementController: BuildingPlacementController;
  private gameInterface: GameInterface;
  private mapRenderer: MapRenderer;
  private moneyService: MoneyService;

  constructor() {
    // Initialize core systems
    this.cityGrid = new CityGrid(20, 20);
    this.eventSystem = new EventSystem();
    this.moneyService = new MoneyService(this.eventSystem, 50000);
    this.buildingService = new BuildingService(this.cityGrid, this.eventSystem, this.moneyService);
    this.resourceSystem = new ResourceSystem(this.cityGrid, this.eventSystem);

    // Create UI components (in a real app, these would be connected to actual DOM elements)
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    
    const messageContainer = document.createElement('div');
    
    this.mapRenderer = new MapRenderer(canvas);
    this.gameInterface = new GameInterface(this.buildingService, this.mapRenderer, this.resourceSystem, this.eventSystem, messageContainer);
    
    // Initialize placement controller
    this.placementController = new BuildingPlacementController(
      this.buildingService,
      this.gameInterface,
      this.mapRenderer
    );

    this.setupEventListeners();
  }

  /**
   * Demonstrates the complete building placement workflow
   */
  async demonstratePlacementWorkflow(): Promise<void> {
    console.log('=== Building Placement System Demo ===\n');

    // 1. Show initial state
    console.log(`Initial budget: $${this.buildingService.getCurrentBudget()}`);
    console.log(`Grid size: ${this.cityGrid.getWidth()}x${this.cityGrid.getHeight()}`);
    console.log(`Available building types: ${this.placementController.getAllBuildingTypes().join(', ')}\n`);

    // 2. Demonstrate building type selection with visual feedback
    console.log('--- Selecting Residential Building ---');
    this.placementController.selectBuildingType(BuildingType.RESIDENTIAL);
    
    const residentialLocations = this.placementController.getAvailablePlacements(BuildingType.RESIDENTIAL);
    console.log(`Available locations for residential: ${residentialLocations.length}`);
    console.log(`Cost: $${this.placementController.getBuildingCost(BuildingType.RESIDENTIAL)}\n`);

    // 3. Demonstrate successful placement
    console.log('--- Placing Buildings ---');
    const positions: Position[] = [
      { x: 5, y: 5 },
      { x: 7, y: 5 },
      { x: 9, y: 5 }
    ];

    for (const position of positions) {
      const result = this.placementController.attemptPlacement(position);
      console.log(`Placement at (${position.x}, ${position.y}): ${result.success ? 'SUCCESS' : 'FAILED'}`);
      if (result.success) {
        console.log(`  Cost deducted: $${result.costDeducted}`);
        console.log(`  Remaining budget: $${this.buildingService.getCurrentBudget()}`);
      } else {
        console.log(`  Error: ${result.error}`);
      }
    }

    // 4. Demonstrate validation errors
    console.log('\n--- Testing Error Handling ---');
    
    // Try to place on occupied location
    const occupiedResult = this.placementController.attemptPlacement({ x: 5, y: 5 });
    console.log(`Placing on occupied location: ${occupiedResult.success ? 'SUCCESS' : 'FAILED'}`);
    if (!occupiedResult.success) {
      console.log(`  Error: ${occupiedResult.error}`);
    }

    // Try to place outside grid
    const outsideResult = this.placementController.attemptPlacement({ x: 25, y: 25 });
    console.log(`Placing outside grid: ${outsideResult.success ? 'SUCCESS' : 'FAILED'}`);
    if (!outsideResult.success) {
      console.log(`  Error: ${outsideResult.error}`);
    }

    // 5. Demonstrate budget constraints
    console.log('\n--- Testing Budget Constraints ---');
    
    // Reduce budget to test insufficient funds
    this.buildingService.setBudget(500);
    console.log(`Reduced budget to: $${this.buildingService.getCurrentBudget()}`);
    
    this.placementController.selectBuildingType(BuildingType.COMMERCIAL);
    const commercialLocations = this.placementController.getAvailablePlacements(BuildingType.COMMERCIAL);
    console.log(`Available locations for commercial with low budget: ${commercialLocations.length}`);

    // 6. Demonstrate different building types
    console.log('\n--- Testing Different Building Types ---');
    
    // Restore budget
    this.buildingService.setBudget(100000);
    
    const buildingTypes = [BuildingType.COMMERCIAL, BuildingType.INDUSTRIAL, BuildingType.POWER_PLANT];
    const testPositions = [{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 5, y: 1 }];

    for (let i = 0; i < buildingTypes.length; i++) {
      const type = buildingTypes[i];
      const position = testPositions[i];
      
      this.placementController.selectBuildingType(type);
      const result = this.placementController.attemptPlacement(position);
      
      console.log(`${type} at (${position.x}, ${position.y}): ${result.success ? 'SUCCESS' : 'FAILED'}`);
      if (result.success) {
        console.log(`  Cost: $${result.costDeducted}`);
      }
    }

    // 7. Show final state
    console.log('\n--- Final State ---');
    console.log(`Final budget: $${this.buildingService.getCurrentBudget()}`);
    console.log(`Total buildings placed: ${this.buildingService.getAllBuildings().length}`);
    
    const buildingsByType = this.buildingService.getAllBuildings().reduce((acc, building) => {
      acc[building.type] = (acc[building.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    console.log('Buildings by type:', buildingsByType);
  }

  /**
   * Demonstrates visual feedback system
   */
  demonstrateVisualFeedback(): void {
    console.log('\n=== Visual Feedback Demo ===');
    
    // Select building type to show available placements
    this.placementController.selectBuildingType(BuildingType.RESIDENTIAL);
    console.log('Selected residential building - available locations highlighted');
    
    // Clear selection to hide highlights
    setTimeout(() => {
      this.placementController.clearSelection();
      console.log('Selection cleared - highlights removed');
    }, 2000);
  }

  /**
   * Demonstrates event system integration
   */
  demonstrateEventSystem(): void {
    console.log('\n=== Event System Demo ===');
    
    let eventCount = 0;
    
    // Subscribe to building placement events
    this.eventSystem.subscribe('building_placed', (event) => {
      eventCount++;
      console.log(`Event ${eventCount}: Building placed at (${event.data.position.x}, ${event.data.position.y})`);
      console.log(`  Type: ${event.data.building.type}`);
      console.log(`  Cost: $${event.data.costDeducted}`);
    });

    // Place some buildings to trigger events
    const positions = [{ x: 10, y: 10 }, { x: 12, y: 10 }];
    
    for (const position of positions) {
      this.placementController.selectBuildingType(BuildingType.RESIDENTIAL);
      this.placementController.attemptPlacement(position);
    }
  }

  private setupEventListeners(): void {
    // Listen for placement events to update UI
    this.eventSystem.subscribe('building_placed', (event) => {
      // In a real application, this would update the visual representation
      console.log(`UI Update: Building placed at (${event.data.position.x}, ${event.data.position.y})`);
    });

    // Listen for placement failures
    this.eventSystem.subscribe('building_placement_failed', (event) => {
      console.log(`UI Update: Placement failed - ${event.data.error}`);
    });
  }

  /**
   * Validates that all requirements are met
   */
  validateRequirements(): boolean {
    console.log('\n=== Requirement Validation ===');
    
    const requirements = [
      {
        id: '1.1',
        description: 'Highlight available placement locations when building type selected',
        test: () => {
          this.placementController.selectBuildingType(BuildingType.RESIDENTIAL);
          const locations = this.placementController.getAvailablePlacements(BuildingType.RESIDENTIAL);
          return locations.length > 0;
        }
      },
      {
        id: '1.2', 
        description: 'Place building on valid grid location',
        test: () => {
          const result = this.placementController.attemptPlacement({ x: 15, y: 15 });
          return result.success;
        }
      },
      {
        id: '1.3',
        description: 'Prevent placement on occupied location with error message',
        test: () => {
          // Try to place on same location again
          const result = this.placementController.attemptPlacement({ x: 15, y: 15 });
          return !result.success && result.error?.includes('occupied');
        }
      },
      {
        id: '1.5',
        description: 'Deduct appropriate cost when building is placed',
        test: () => {
          const initialBudget = this.buildingService.getCurrentBudget();
          const result = this.placementController.attemptPlacement({ x: 16, y: 16 });
          const finalBudget = this.buildingService.getCurrentBudget();
          return result.success && (initialBudget - finalBudget) === result.costDeducted;
        }
      }
    ];

    let allPassed = true;
    
    for (const requirement of requirements) {
      try {
        const passed = requirement.test();
        console.log(`✓ Requirement ${requirement.id}: ${passed ? 'PASSED' : 'FAILED'}`);
        console.log(`  ${requirement.description}`);
        
        if (!passed) {
          allPassed = false;
        }
      } catch (error) {
        console.log(`✗ Requirement ${requirement.id}: ERROR`);
        console.log(`  ${requirement.description}`);
        console.log(`  Error: ${error}`);
        allPassed = false;
      }
    }

    console.log(`\nOverall: ${allPassed ? 'ALL REQUIREMENTS PASSED' : 'SOME REQUIREMENTS FAILED'}`);
    return allPassed;
  }
}

// Example usage
export function runBuildingPlacementDemo(): void {
  const demo = new BuildingPlacementExample();
  
  // Run all demonstrations
  demo.demonstratePlacementWorkflow()
    .then(() => demo.demonstrateVisualFeedback())
    .then(() => demo.demonstrateEventSystem())
    .then(() => demo.validateRequirements())
    .catch(error => console.error('Demo failed:', error));
}