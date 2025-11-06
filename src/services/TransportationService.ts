import { Position } from '../models/Position';
import { TrafficData } from '../models/Resource';
import { ICityGrid } from '../core/CityGrid';
import { IMoneySystem } from './MoneyService';
import { IEventSystem, GameEvent } from '../core/EventSystem';
import { Building, BuildingType } from '../models/Building';
import { Citizen } from '../models/Citizen';
import { ExpenseCategory } from '../models/GameState';

export interface ITransportationSystem {
  buildRoad(start: Position, end: Position): boolean;
  buildPowerLine(start: Position, end: Position): boolean;
  calculateTraffic(): TrafficData;
  updateTrafficFlow(deltaTime: number): void;
  getRoadCost(start: Position, end: Position): number;
  getPowerLineCost(start: Position, end: Position): number;
  hasRoadAccess(position: Position): boolean;
  hasPowerLineAccess(position: Position): boolean;
}

export interface InfrastructureCosts {
  roadCostPerTile: number;
  powerLineCostPerTile: number;
}

export class TransportationService implements ITransportationSystem {
  private trafficData: TrafficData;
  private infrastructureCosts: InfrastructureCosts;

  constructor(
    private cityGrid: ICityGrid,
    private moneySystem: IMoneySystem,
    private eventSystem: IEventSystem
  ) {
    this.trafficData = {
      roadUsage: new Map<string, number>(),
      congestionLevel: 0
    };
    
    this.infrastructureCosts = {
      roadCostPerTile: 100,
      powerLineCostPerTile: 50
    };
  }

  buildRoad(start: Position, end: Position): boolean {
    // Validate positions
    if (!this.cityGrid.isValidPosition(start.x, start.y) || 
        !this.cityGrid.isValidPosition(end.x, end.y)) {
      return false;
    }

    // Calculate cost
    const cost = this.getRoadCost(start, end);
    
    // Check if city can afford it
    if (!this.moneySystem.canAfford(cost)) {
      this.eventSystem.emit({
        type: 'infrastructure_build_failed',
        data: { 
          type: 'road', 
          reason: 'insufficient_funds', 
          cost,
          currentBudget: this.moneySystem.getCurrentBudget()
        },
        timestamp: Date.now()
      });
      return false;
    }

    // Build road along the path
    const path = this.calculatePath(start, end);
    let successfulPlacements = 0;

    for (const position of path) {
      const cell = this.cityGrid.getCell(position.x, position.y);
      
      // Don't place road if there's a building
      if (cell.building) {
        continue;
      }

      // Place road
      if (this.cityGrid.setRoad(position.x, position.y, true)) {
        successfulPlacements++;
      }
    }

    if (successfulPlacements > 0) {
      // Deduct cost proportional to successful placements
      const actualCost = (cost * successfulPlacements) / path.length;
      this.moneySystem.addExpense(actualCost, ExpenseCategory.CONSTRUCTION);
      
      this.eventSystem.emit({
        type: 'road_built',
        data: { 
          start, 
          end, 
          tilesPlaced: successfulPlacements,
          cost: actualCost
        },
        timestamp: Date.now()
      });
      
      return true;
    }

    return false;
  }

  buildPowerLine(start: Position, end: Position): boolean {
    // Validate positions
    if (!this.cityGrid.isValidPosition(start.x, start.y) || 
        !this.cityGrid.isValidPosition(end.x, end.y)) {
      return false;
    }

    // Calculate cost
    const cost = this.getPowerLineCost(start, end);
    
    // Check if city can afford it
    if (!this.moneySystem.canAfford(cost)) {
      this.eventSystem.emit({
        type: 'infrastructure_build_failed',
        data: { 
          type: 'power_line', 
          reason: 'insufficient_funds', 
          cost,
          currentBudget: this.moneySystem.getCurrentBudget()
        },
        timestamp: Date.now()
      });
      return false;
    }

    // Build power line along the path
    const path = this.calculatePath(start, end);
    let successfulPlacements = 0;

    for (const position of path) {
      // Place power line (can coexist with buildings and roads)
      if (this.cityGrid.setPowerLine(position.x, position.y, true)) {
        successfulPlacements++;
      }
    }

    if (successfulPlacements > 0) {
      // Deduct cost proportional to successful placements
      const actualCost = (cost * successfulPlacements) / path.length;
      this.moneySystem.addExpense(actualCost, ExpenseCategory.CONSTRUCTION);
      
      this.eventSystem.emit({
        type: 'power_line_built',
        data: { 
          start, 
          end, 
          tilesPlaced: successfulPlacements,
          cost: actualCost
        },
        timestamp: Date.now()
      });
      
      return true;
    }

    return false;
  }

  getRoadCost(start: Position, end: Position): number {
    const path = this.calculatePath(start, end);
    return path.length * this.infrastructureCosts.roadCostPerTile;
  }

  getPowerLineCost(start: Position, end: Position): number {
    const path = this.calculatePath(start, end);
    return path.length * this.infrastructureCosts.powerLineCostPerTile;
  }

  hasRoadAccess(position: Position): boolean {
    // Check if the position itself has a road
    const cell = this.cityGrid.getCell(position.x, position.y);
    if (cell.hasRoad) {
      return true;
    }

    // Check adjacent cells for road access
    const adjacentPositions = [
      { x: position.x - 1, y: position.y },
      { x: position.x + 1, y: position.y },
      { x: position.x, y: position.y - 1 },
      { x: position.x, y: position.y + 1 }
    ];

    for (const adjPos of adjacentPositions) {
      if (this.cityGrid.isValidPosition(adjPos.x, adjPos.y)) {
        const adjCell = this.cityGrid.getCell(adjPos.x, adjPos.y);
        if (adjCell.hasRoad) {
          return true;
        }
      }
    }

    return false;
  }

  hasPowerLineAccess(position: Position): boolean {
    // Check if the position itself has a power line
    const cell = this.cityGrid.getCell(position.x, position.y);
    if (cell.hasPowerLine) {
      return true;
    }

    // Check adjacent cells for power line access
    const adjacentPositions = [
      { x: position.x - 1, y: position.y },
      { x: position.x + 1, y: position.y },
      { x: position.x, y: position.y - 1 },
      { x: position.x, y: position.y + 1 }
    ];

    for (const adjPos of adjacentPositions) {
      if (this.cityGrid.isValidPosition(adjPos.x, adjPos.y)) {
        const adjCell = this.cityGrid.getCell(adjPos.x, adjPos.y);
        if (adjCell.hasPowerLine) {
          return true;
        }
      }
    }

    return false;
  }

  calculateTraffic(): TrafficData {
    // Reset traffic data
    this.trafficData.roadUsage.clear();
    
    // Get all buildings and citizens to calculate traffic
    const buildings = this.cityGrid.getAllBuildings();
    const citizens = this.getCitizensFromBuildings(buildings);
    
    // Calculate traffic based on citizen commuting patterns
    for (const citizen of citizens) {
      if (citizen.home && citizen.workplace) {
        this.calculateCommutingTraffic(citizen.home, citizen.workplace);
      }
    }
    
    // Calculate congestion level based on road usage
    this.calculateCongestionLevel();
    
    return this.trafficData;
  }

  updateTrafficFlow(deltaTime: number): void {
    // Recalculate traffic periodically
    this.calculateTraffic();
    
    // Update building efficiency based on road access
    this.updateBuildingEfficiencyBasedOnRoadAccess();
    
    // Emit traffic update event
    this.eventSystem.emit({
      type: 'traffic_updated',
      data: {
        trafficData: this.trafficData,
        timestamp: Date.now()
      },
      timestamp: Date.now()
    });
  }

  private calculatePath(start: Position, end: Position): Position[] {
    // Simple straight-line path calculation
    // For a more sophisticated implementation, we could use A* pathfinding
    const path: Position[] = [];
    
    const dx = Math.abs(end.x - start.x);
    const dy = Math.abs(end.y - start.y);
    const sx = start.x < end.x ? 1 : -1;
    const sy = start.y < end.y ? 1 : -1;
    
    let err = dx - dy;
    let x = start.x;
    let y = start.y;
    
    while (true) {
      path.push({ x, y });
      
      if (x === end.x && y === end.y) {
        break;
      }
      
      const e2 = 2 * err;
      
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
    
    return path;
  }

  private getCitizensFromBuildings(buildings: Building[]): Citizen[] {
    // For now, simulate citizens based on residential buildings
    // In a full implementation, this would come from the CitizenService
    const citizens: Citizen[] = [];
    
    const residentialBuildings = buildings.filter(b => b.type === BuildingType.RESIDENTIAL);
    const workplaceBuildings = buildings.filter(b => 
      b.type === BuildingType.COMMERCIAL || b.type === BuildingType.INDUSTRIAL
    );
    
    // Create simulated citizens for traffic calculation
    residentialBuildings.forEach((home, homeIndex) => {
      const citizensPerBuilding = 4; // Average citizens per residential building
      
      for (let i = 0; i < citizensPerBuilding; i++) {
        // Assign workplace (if available)
        const workplace = workplaceBuildings[homeIndex % workplaceBuildings.length];
        
        const citizen = new Citizen(
          `citizen_${homeIndex}_${i}`,
          home.position,
          workplace?.position
        );
        
        // Update needs based on city conditions
        citizen.updateNeeds(
          0.8, // housing
          workplace ? 0.8 : 0.2, // employment
          0.6, // services
          0.7  // safety
        );
        
        citizens.push(citizen);
      }
    });
    
    return citizens;
  }

  private calculateCommutingTraffic(home: Position, workplace: Position): void {
    // Find the best path using roads
    const path = this.findRoadPath(home, workplace);
    
    if (path.length === 0) {
      return; // No road connection
    }
    
    // Add traffic to each road segment in the path
    for (let i = 0; i < path.length - 1; i++) {
      const current = path[i];
      const next = path[i + 1];
      const roadKey = `${current.x},${current.y}-${next.x},${next.y}`;
      
      const currentUsage = this.trafficData.roadUsage.get(roadKey) || 0;
      this.trafficData.roadUsage.set(roadKey, currentUsage + 1);
    }
  }

  private findRoadPath(start: Position, end: Position): Position[] {
    // Simple pathfinding that prefers roads
    // In a full implementation, this would use A* with road preference
    const path: Position[] = [];
    
    // For now, use direct path and check if roads exist
    const directPath = this.calculatePath(start, end);
    
    // Filter path to only include positions with road access
    for (const pos of directPath) {
      if (this.cityGrid.isValidPosition(pos.x, pos.y)) {
        const cell = this.cityGrid.getCell(pos.x, pos.y);
        if (cell.hasRoad || this.hasRoadAccess(pos)) {
          path.push(pos);
        }
      }
    }
    
    return path;
  }

  private calculateCongestionLevel(): void {
    if (this.trafficData.roadUsage.size === 0) {
      this.trafficData.congestionLevel = 0;
      return;
    }
    
    // Calculate average traffic per road
    let totalTraffic = 0;
    let maxTraffic = 0;
    
    for (const usage of this.trafficData.roadUsage.values()) {
      totalTraffic += usage;
      maxTraffic = Math.max(maxTraffic, usage);
    }
    
    const averageTraffic = totalTraffic / this.trafficData.roadUsage.size;
    
    // Congestion level is based on the ratio of max traffic to average
    // Scale from 0 to 1, where 1 is heavy congestion
    this.trafficData.congestionLevel = Math.min(1, maxTraffic / Math.max(1, averageTraffic * 2));
  }

  private updateBuildingEfficiencyBasedOnRoadAccess(): void {
    const buildings = this.cityGrid.getAllBuildings();
    
    for (const building of buildings) {
      const hasAccess = this.hasRoadAccess(building.position);
      
      // Reduce efficiency for buildings without road access
      if (!hasAccess) {
        building.efficiency = Math.max(0.3, building.efficiency * 0.8);
        
        this.eventSystem.emit({
          type: 'building_efficiency_reduced',
          data: {
            buildingId: building.id,
            position: building.position,
            reason: 'no_road_access',
            newEfficiency: building.efficiency
          },
          timestamp: Date.now()
        });
      } else {
        // Restore efficiency for buildings with road access
        building.efficiency = Math.min(1.0, building.efficiency * 1.1);
      }
    }
  }
}