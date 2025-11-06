import { Position } from '../models/Position';
import { PowerGrid, WaterNetwork, ResourceStatus } from '../models/Resource';
import { ICityGrid } from '../core/CityGrid';
import { Building, BuildingType } from '../models/Building';
import { IEventSystem } from '../core/EventSystem';

export interface IResourceSystem {
  calculatePowerGrid(): PowerGrid;
  calculateWaterNetwork(): WaterNetwork;
  getResourceStatus(position: Position): ResourceStatus;
  updateResourceDistribution(): void;
  hasResourceShortage(): boolean;
  getShortageAreas(): Position[];
}

export class ResourceSystem implements IResourceSystem {
  private powerGrid: PowerGrid;
  private waterNetwork: WaterNetwork;
  private lastUpdateTime: number = 0;

  constructor(
    private cityGrid: ICityGrid,
    private eventSystem: IEventSystem
  ) {
    this.powerGrid = {
      totalGeneration: 0,
      totalConsumption: 0,
      coverage: new Map()
    };
    
    this.waterNetwork = {
      totalSupply: 0,
      totalDemand: 0,
      coverage: new Map()
    };

    // Subscribe to simulation updates
    this.eventSystem.subscribe('simulation.update', (event) => {
      this.updateResourceDistribution();
    });

    // Subscribe to building placement events
    this.eventSystem.subscribe('building.placed', () => {
      this.updateResourceDistribution();
    });

    this.eventSystem.subscribe('building.removed', () => {
      this.updateResourceDistribution();
    });
  }

  calculatePowerGrid(): PowerGrid {
    const buildings = this.cityGrid.getAllBuildings();
    let totalGeneration = 0;
    let totalConsumption = 0;
    const coverage = new Map<string, boolean>();

    // Calculate total generation and consumption
    for (const building of buildings) {
      if (building.type === BuildingType.POWER_PLANT) {
        totalGeneration += building.powerGeneration * building.efficiency;
      }
      totalConsumption += building.powerConsumption;
    }

    // Calculate power distribution using flood-fill algorithm from power plants
    const powerSources = buildings.filter((b: Building) => b.type === BuildingType.POWER_PLANT);
    const poweredCells = new Set<string>();

    for (const powerPlant of powerSources) {
      this.distributePowerFromSource(powerPlant.position, poweredCells, 50); // 50 cell radius
    }

    // Update coverage map
    for (let x = 0; x < this.cityGrid.getWidth(); x++) {
      for (let y = 0; y < this.cityGrid.getHeight(); y++) {
        const cellKey = `${x},${y}`;
        const cell = this.cityGrid.getCell(x, y);
        const hasPower = poweredCells.has(cellKey) || cell.hasPowerLine;
        coverage.set(cellKey, hasPower);
        
        // Update grid cell resource status
        const currentResources = cell.resources;
        this.cityGrid.updateResourceStatus(x, y, {
          ...currentResources,
          hasPower,
          powerCapacity: hasPower ? Math.max(0, totalGeneration - totalConsumption) : 0
        });
      }
    }

    this.powerGrid = {
      totalGeneration,
      totalConsumption,
      coverage
    };

    return this.powerGrid;
  }

  calculateWaterNetwork(): WaterNetwork {
    const buildings = this.cityGrid.getAllBuildings();
    let totalSupply = 0;
    let totalDemand = 0;
    const coverage = new Map<string, boolean>();

    // Calculate total supply and demand
    for (const building of buildings) {
      if (building.type === BuildingType.WATER_TREATMENT) {
        totalSupply += building.waterGeneration * building.efficiency;
      }
      totalDemand += building.waterConsumption;
    }

    // Calculate water distribution from water treatment plants
    const waterSources = buildings.filter((b: Building) => b.type === BuildingType.WATER_TREATMENT);
    const wateredCells = new Set<string>();

    for (const waterPlant of waterSources) {
      this.distributeWaterFromSource(waterPlant.position, wateredCells, 40); // 40 cell radius
    }

    // Update coverage map
    for (let x = 0; x < this.cityGrid.getWidth(); x++) {
      for (let y = 0; y < this.cityGrid.getHeight(); y++) {
        const cellKey = `${x},${y}`;
        const cell = this.cityGrid.getCell(x, y);
        const hasWater = wateredCells.has(cellKey);
        coverage.set(cellKey, hasWater);
        
        // Update grid cell resource status
        const currentResources = cell.resources;
        this.cityGrid.updateResourceStatus(x, y, {
          ...currentResources,
          hasWater,
          waterCapacity: hasWater ? Math.max(0, totalSupply - totalDemand) : 0
        });
      }
    }

    this.waterNetwork = {
      totalSupply,
      totalDemand,
      coverage
    };

    return this.waterNetwork;
  }

  getResourceStatus(position: Position): ResourceStatus {
    if (!this.cityGrid.isValidPosition(position.x, position.y)) {
      return {
        hasPower: false,
        hasWater: false,
        powerCapacity: 0,
        waterCapacity: 0
      };
    }

    return this.cityGrid.getCell(position.x, position.y).resources;
  }

  updateResourceDistribution(): void {
    const currentTime = Date.now();
    
    // Throttle updates to avoid excessive calculations
    if (currentTime - this.lastUpdateTime < 1000) { // Update at most once per second
      return;
    }
    
    this.lastUpdateTime = currentTime;

    // Recalculate both grids
    const oldPowerGrid = { ...this.powerGrid };
    const oldWaterNetwork = { ...this.waterNetwork };
    
    this.calculatePowerGrid();
    this.calculateWaterNetwork();

    // Check for shortages and emit events
    this.checkForShortages(oldPowerGrid, oldWaterNetwork);
    
    // Update building efficiency based on resource availability
    this.updateBuildingEfficiency();
  }

  hasResourceShortage(): boolean {
    return this.powerGrid.totalConsumption > this.powerGrid.totalGeneration ||
           this.waterNetwork.totalDemand > this.waterNetwork.totalSupply;
  }

  getShortageAreas(): Position[] {
    const shortageAreas: Position[] = [];
    
    for (let x = 0; x < this.cityGrid.getWidth(); x++) {
      for (let y = 0; y < this.cityGrid.getHeight(); y++) {
        const cell = this.cityGrid.getCell(x, y);
        if (cell.building && (!cell.resources.hasPower || !cell.resources.hasWater)) {
          const needsPower = cell.building.powerConsumption > 0;
          const needsWater = cell.building.waterConsumption > 0;
          
          if ((needsPower && !cell.resources.hasPower) || 
              (needsWater && !cell.resources.hasWater)) {
            shortageAreas.push({ x, y });
          }
        }
      }
    }
    
    return shortageAreas;
  }

  private distributePowerFromSource(source: Position, poweredCells: Set<string>, maxRadius: number): void {
    const visited = new Set<string>();
    const queue: Array<{pos: Position, distance: number}> = [{pos: source, distance: 0}];
    
    while (queue.length > 0) {
      const {pos, distance} = queue.shift()!;
      const cellKey = `${pos.x},${pos.y}`;
      
      if (visited.has(cellKey) || distance > maxRadius) {
        continue;
      }
      
      visited.add(cellKey);
      poweredCells.add(cellKey);
      
      // Add adjacent cells to queue if they have power lines or are within close range
      const adjacentPositions = [
        {x: pos.x + 1, y: pos.y},
        {x: pos.x - 1, y: pos.y},
        {x: pos.x, y: pos.y + 1},
        {x: pos.x, y: pos.y - 1}
      ];
      
      for (const adjPos of adjacentPositions) {
        if (this.cityGrid.isValidPosition(adjPos.x, adjPos.y)) {
          const adjCell = this.cityGrid.getCell(adjPos.x, adjPos.y);
          const adjKey = `${adjPos.x},${adjPos.y}`;
          
          if (!visited.has(adjKey)) {
            // Power spreads through power lines or to adjacent cells within short range
            if (adjCell.hasPowerLine || distance < 3) {
              queue.push({pos: adjPos, distance: distance + 1});
            }
          }
        }
      }
    }
  }

  private distributeWaterFromSource(source: Position, wateredCells: Set<string>, maxRadius: number): void {
    // Water distribution is simpler - it spreads in a radius from water treatment plants
    const radiusSquared = maxRadius * maxRadius;
    
    for (let x = Math.max(0, source.x - maxRadius); x <= Math.min(this.cityGrid.getWidth() - 1, source.x + maxRadius); x++) {
      for (let y = Math.max(0, source.y - maxRadius); y <= Math.min(this.cityGrid.getHeight() - 1, source.y + maxRadius); y++) {
        const distanceSquared = (x - source.x) ** 2 + (y - source.y) ** 2;
        
        if (distanceSquared <= radiusSquared) {
          const cellKey = `${x},${y}`;
          wateredCells.add(cellKey);
        }
      }
    }
  }

  private checkForShortages(oldPowerGrid: PowerGrid, oldWaterNetwork: WaterNetwork): void {
    // Check for new power shortages
    if (this.powerGrid.totalConsumption > this.powerGrid.totalGeneration &&
        oldPowerGrid.totalConsumption <= oldPowerGrid.totalGeneration) {
      this.eventSystem.emit({
        type: 'resource.shortage.power',
        data: {
          deficit: this.powerGrid.totalConsumption - this.powerGrid.totalGeneration,
          affectedAreas: this.getShortageAreas()
        },
        timestamp: Date.now()
      });
    }

    // Check for new water shortages
    if (this.waterNetwork.totalDemand > this.waterNetwork.totalSupply &&
        oldWaterNetwork.totalDemand <= oldWaterNetwork.totalSupply) {
      this.eventSystem.emit({
        type: 'resource.shortage.water',
        data: {
          deficit: this.waterNetwork.totalDemand - this.waterNetwork.totalSupply,
          affectedAreas: this.getShortageAreas()
        },
        timestamp: Date.now()
      });
    }
  }

  private updateBuildingEfficiency(): void {
    const buildings = this.cityGrid.getAllBuildings();
    
    for (const building of buildings) {
      const resourceStatus = this.getResourceStatus(building.position);
      const canOperate = building.canOperate(resourceStatus.hasPower, resourceStatus.hasWater);
      
      // Reduce efficiency if building can't operate properly
      if (!canOperate) {
        building.efficiency = Math.max(0.1, building.efficiency * 0.5); // Reduce to 50% or minimum 10%
        
        this.eventSystem.emit({
          type: 'building.efficiency.reduced',
          data: {
            buildingId: building.id,
            position: building.position,
            newEfficiency: building.efficiency,
            reason: !resourceStatus.hasPower ? 'power_shortage' : 'water_shortage'
          },
          timestamp: Date.now()
        });
      } else if (building.efficiency < 1.0) {
        // Gradually restore efficiency when resources are available
        building.efficiency = Math.min(1.0, building.efficiency + 0.1);
      }
    }
  }
}