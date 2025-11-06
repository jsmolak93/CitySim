import { CityGrid } from '../core/CityGrid';
import { EventSystem } from '../core/EventSystem';
import { MoneyService } from '../services/MoneyService';
import { TransportationService } from '../services/TransportationService';
import { BuildingFactory, BuildingType } from '../models/Building';

/**
 * Example demonstrating the Transportation System functionality
 * Shows road and power line placement, cost calculation, and traffic simulation
 */
export class TransportationExample {
  private cityGrid: CityGrid;
  private eventSystem: EventSystem;
  private moneyService: MoneyService;
  private transportationService: TransportationService;

  constructor() {
    this.cityGrid = new CityGrid(20, 20);
    this.eventSystem = new EventSystem();
    this.moneyService = new MoneyService(this.eventSystem, 100000); // Start with $100,000
    this.transportationService = new TransportationService(
      this.cityGrid,
      this.moneyService,
      this.eventSystem
    );

    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    // Listen for infrastructure events
    this.eventSystem.subscribe('road_built', (event) => {
      console.log(`Road built from (${event.data.start.x},${event.data.start.y}) to (${event.data.end.x},${event.data.end.y})`);
      console.log(`Cost: $${event.data.cost}, Tiles placed: ${event.data.tilesPlaced}`);
    });

    this.eventSystem.subscribe('power_line_built', (event) => {
      console.log(`Power line built from (${event.data.start.x},${event.data.start.y}) to (${event.data.end.x},${event.data.end.y})`);
      console.log(`Cost: $${event.data.cost}, Tiles placed: ${event.data.tilesPlaced}`);
    });

    this.eventSystem.subscribe('infrastructure_build_failed', (event) => {
      console.log(`Infrastructure build failed: ${event.data.reason}`);
      console.log(`Required: $${event.data.cost}, Available: $${event.data.currentBudget}`);
    });

    this.eventSystem.subscribe('traffic_updated', (event) => {
      console.log(`Traffic updated - Congestion level: ${event.data.trafficData.congestionLevel.toFixed(2)}`);
      console.log(`Active roads: ${event.data.trafficData.roadUsage.size}`);
    });

    this.eventSystem.subscribe('building_efficiency_reduced', (event) => {
      console.log(`Building efficiency reduced at (${event.data.position.x},${event.data.position.y}): ${event.data.reason}`);
      console.log(`New efficiency: ${event.data.newEfficiency.toFixed(2)}`);
    });
  }

  /**
   * Demonstrates basic road and power line construction
   */
  runBasicInfrastructureExample(): void {
    console.log('\n=== Basic Infrastructure Example ===');
    console.log(`Starting budget: $${this.moneyService.getCurrentBudget()}`);

    // Build a main road from (5,5) to (15,5)
    const roadStart = { x: 5, y: 5 };
    const roadEnd = { x: 15, y: 5 };
    
    console.log(`\nBuilding road from (${roadStart.x},${roadStart.y}) to (${roadEnd.x},${roadEnd.y})`);
    const roadCost = this.transportationService.getRoadCost(roadStart, roadEnd);
    console.log(`Estimated cost: $${roadCost}`);
    
    const roadBuilt = this.transportationService.buildRoad(roadStart, roadEnd);
    console.log(`Road construction ${roadBuilt ? 'successful' : 'failed'}`);

    // Build a power line from (3,3) to (17,7)
    const powerStart = { x: 3, y: 3 };
    const powerEnd = { x: 17, y: 7 };
    
    console.log(`\nBuilding power line from (${powerStart.x},${powerStart.y}) to (${powerEnd.x},${powerEnd.y})`);
    const powerCost = this.transportationService.getPowerLineCost(powerStart, powerEnd);
    console.log(`Estimated cost: $${powerCost}`);
    
    const powerBuilt = this.transportationService.buildPowerLine(powerStart, powerEnd);
    console.log(`Power line construction ${powerBuilt ? 'successful' : 'failed'}`);

    console.log(`\nRemaining budget: $${this.moneyService.getCurrentBudget()}`);
  }

  /**
   * Demonstrates traffic calculation with buildings and simulated citizens
   */
  runTrafficSimulationExample(): void {
    console.log('\n=== Traffic Simulation Example ===');

    // Place some buildings to generate traffic
    const residentialPos = { x: 6, y: 6 };
    const commercialPos = { x: 14, y: 6 };
    const industrialPos = { x: 10, y: 10 };

    // Create and place buildings
    const residential = BuildingFactory.createBuilding(BuildingType.RESIDENTIAL, residentialPos);
    const commercial = BuildingFactory.createBuilding(BuildingType.COMMERCIAL, commercialPos);
    const industrial = BuildingFactory.createBuilding(BuildingType.INDUSTRIAL, industrialPos);

    this.cityGrid.placeBuilding(residential, residentialPos.x, residentialPos.y);
    this.cityGrid.placeBuilding(commercial, commercialPos.x, commercialPos.y);
    this.cityGrid.placeBuilding(industrial, industrialPos.x, industrialPos.y);

    console.log('Placed buildings:');
    console.log(`- Residential at (${residentialPos.x},${residentialPos.y})`);
    console.log(`- Commercial at (${commercialPos.x},${commercialPos.y})`);
    console.log(`- Industrial at (${industrialPos.x},${industrialPos.y})`);

    // Calculate initial traffic
    console.log('\nCalculating traffic...');
    const trafficData = this.transportationService.calculateTraffic();
    
    console.log(`Roads with traffic: ${trafficData.roadUsage.size}`);
    console.log(`Congestion level: ${trafficData.congestionLevel.toFixed(2)}`);

    // Show road usage details
    if (trafficData.roadUsage.size > 0) {
      console.log('\nRoad usage details:');
      for (const [road, usage] of trafficData.roadUsage.entries()) {
        console.log(`  ${road}: ${usage} commuters`);
      }
    }

    // Update traffic flow (simulates time passing)
    console.log('\nUpdating traffic flow...');
    this.transportationService.updateTrafficFlow(1000); // 1 second delta
  }

  /**
   * Demonstrates road access checking and building efficiency impact
   */
  runRoadAccessExample(): void {
    console.log('\n=== Road Access Example ===');

    // Place a building without road access
    const isolatedPos = { x: 2, y: 2 };
    const isolated = BuildingFactory.createBuilding(BuildingType.COMMERCIAL, isolatedPos);
    this.cityGrid.placeBuilding(isolated, isolatedPos.x, isolatedPos.y);

    console.log(`Building placed at (${isolatedPos.x},${isolatedPos.y})`);
    console.log(`Initial efficiency: ${isolated.efficiency}`);
    
    const hasAccess = this.transportationService.hasRoadAccess(isolatedPos);
    console.log(`Has road access: ${hasAccess}`);

    // Update traffic flow to trigger efficiency reduction
    this.transportationService.updateTrafficFlow(1000);
    console.log(`Efficiency after traffic update: ${isolated.efficiency.toFixed(2)}`);

    // Build a road to connect the building
    const roadToBuilding = this.transportationService.buildRoad({ x: 5, y: 5 }, isolatedPos);
    console.log(`Road to building built: ${roadToBuilding}`);

    if (roadToBuilding) {
      const hasAccessNow = this.transportationService.hasRoadAccess(isolatedPos);
      console.log(`Has road access now: ${hasAccessNow}`);
      
      // Update again to restore efficiency
      this.transportationService.updateTrafficFlow(1000);
      console.log(`Efficiency after road connection: ${isolated.efficiency.toFixed(2)}`);
    }
  }

  /**
   * Demonstrates cost calculation and budget management
   */
  runBudgetExample(): void {
    console.log('\n=== Budget Management Example ===');
    
    // Set a low budget to demonstrate failure
    this.moneyService.setBudget(50);
    console.log(`Set budget to: $${this.moneyService.getCurrentBudget()}`);

    // Try to build expensive infrastructure
    const expensiveStart = { x: 0, y: 0 };
    const expensiveEnd = { x: 19, y: 19 };
    
    const cost = this.transportationService.getRoadCost(expensiveStart, expensiveEnd);
    console.log(`Attempting to build road costing $${cost}`);
    
    const success = this.transportationService.buildRoad(expensiveStart, expensiveEnd);
    console.log(`Construction ${success ? 'successful' : 'failed due to insufficient funds'}`);

    // Restore budget and try again
    this.moneyService.setBudget(10000);
    console.log(`\nRestored budget to: $${this.moneyService.getCurrentBudget()}`);
    
    const successWithBudget = this.transportationService.buildRoad(expensiveStart, expensiveEnd);
    console.log(`Construction with adequate budget: ${successWithBudget ? 'successful' : 'failed'}`);
    console.log(`Final budget: $${this.moneyService.getCurrentBudget()}`);
  }

  /**
   * Run all examples in sequence
   */
  runAllExamples(): void {
    console.log('Transportation System Examples');
    console.log('==============================');
    
    this.runBasicInfrastructureExample();
    this.runTrafficSimulationExample();
    this.runRoadAccessExample();
    this.runBudgetExample();
    
    console.log('\n=== Examples Complete ===');
  }
}

// Example usage
if (require.main === module) {
  const example = new TransportationExample();
  example.runAllExamples();
}