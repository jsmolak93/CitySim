import { Position } from './Position';

export enum BuildingType {
  RESIDENTIAL = 'residential',
  COMMERCIAL = 'commercial',
  INDUSTRIAL = 'industrial',
  POWER_PLANT = 'power_plant',
  WATER_TREATMENT = 'water_treatment',
  POLICE_STATION = 'police_station'
}

export interface IBuilding {
  id: string;
  type: BuildingType;
  position: Position;
  powerConsumption: number;
  waterConsumption: number;
  cost: number;
  maintenanceCost: number;
  update(deltaTime: number): void;
}

export class Building implements IBuilding {
  public id: string;
  public type: BuildingType;
  public position: Position;
  public level: number;
  public powerConsumption: number;
  public waterConsumption: number;
  public cost: number;
  public maintenanceCost: number;
  public efficiency: number;
  public powerGeneration: number;
  public waterGeneration: number;

  constructor(
    id: string,
    type: BuildingType,
    position: Position,
    config: BuildingConfig
  ) {
    this.id = id;
    this.type = type;
    this.position = position;
    this.level = config.level || 1;
    this.powerConsumption = config.powerConsumption;
    this.waterConsumption = config.waterConsumption;
    this.cost = config.cost;
    this.maintenanceCost = config.maintenanceCost;
    this.efficiency = config.efficiency || 1.0;
    this.powerGeneration = config.powerGeneration || 0;
    this.waterGeneration = config.waterGeneration || 0;
  }

  update(deltaTime: number): void {
    // Update building state over time
    // This can be extended for specific building behaviors
  }

  getNetPowerConsumption(): number {
    return this.powerConsumption - this.powerGeneration;
  }

  getNetWaterConsumption(): number {
    return this.waterConsumption - this.waterGeneration;
  }

  canOperate(hasPower: boolean, hasWater: boolean): boolean {
    const needsPower = this.powerConsumption > 0;
    const needsWater = this.waterConsumption > 0;
    
    return (!needsPower || hasPower) && (!needsWater || hasWater);
  }
}

export interface BuildingConfig {
  level?: number;
  powerConsumption: number;
  waterConsumption: number;
  cost: number;
  maintenanceCost: number;
  efficiency?: number;
  powerGeneration?: number;
  waterGeneration?: number;
}

export class BuildingFactory {
  private static buildingConfigs: Map<BuildingType, BuildingConfig> = new Map([
    [BuildingType.RESIDENTIAL, {
      powerConsumption: 2,
      waterConsumption: 1,
      cost: 1000,
      maintenanceCost: 50,
      efficiency: 1.0
    }],
    [BuildingType.COMMERCIAL, {
      powerConsumption: 5,
      waterConsumption: 3,
      cost: 2500,
      maintenanceCost: 125,
      efficiency: 1.0
    }],
    [BuildingType.INDUSTRIAL, {
      powerConsumption: 10,
      waterConsumption: 8,
      cost: 5000,
      maintenanceCost: 250,
      efficiency: 1.0
    }],
    [BuildingType.POWER_PLANT, {
      powerConsumption: 0,
      waterConsumption: 5,
      cost: 10000,
      maintenanceCost: 500,
      efficiency: 1.0,
      powerGeneration: 50
    }],
    [BuildingType.WATER_TREATMENT, {
      powerConsumption: 8,
      waterConsumption: 0,
      cost: 8000,
      maintenanceCost: 400,
      efficiency: 1.0,
      waterGeneration: 40
    }],
    [BuildingType.POLICE_STATION, {
      powerConsumption: 3,
      waterConsumption: 2,
      cost: 3000,
      maintenanceCost: 150,
      efficiency: 1.0
    }]
  ]);

  static createBuilding(
    type: BuildingType, 
    position: Position, 
    customConfig?: Partial<BuildingConfig>
  ): Building {
    const baseConfig = this.buildingConfigs.get(type);
    
    if (!baseConfig) {
      throw new Error(`Unknown building type: ${type}`);
    }

    const config = { ...baseConfig, ...customConfig };
    const id = this.generateBuildingId(type, position);
    
    return new Building(id, type, position, config);
  }

  static getBuildingConfig(type: BuildingType): BuildingConfig | undefined {
    return this.buildingConfigs.get(type);
  }

  static getAllBuildingTypes(): BuildingType[] {
    return Array.from(this.buildingConfigs.keys());
  }

  static canAffordBuilding(type: BuildingType, budget: number): boolean {
    const config = this.buildingConfigs.get(type);
    return config ? budget >= config.cost : false;
  }

  private static generateBuildingId(type: BuildingType, position: Position): string {
    return `${type}_${position.x}_${position.y}_${Date.now()}`;
  }
}