import { Position } from './Position';

export interface ResourceStatus {
  hasPower: boolean;
  hasWater: boolean;
  powerCapacity: number;
  waterCapacity: number;
}

export interface PowerGrid {
  totalGeneration: number;
  totalConsumption: number;
  coverage: Map<string, boolean>;
}

export interface WaterNetwork {
  totalSupply: number;
  totalDemand: number;
  coverage: Map<string, boolean>;
}

export interface TrafficData {
  roadUsage: Map<string, number>;
  congestionLevel: number;
}

export interface ResourceShortage {
  type: 'power' | 'water';
  deficit: number;
  affectedAreas: Position[];
}

export enum ResourceType {
  POWER = 'power',
  WATER = 'water'
}