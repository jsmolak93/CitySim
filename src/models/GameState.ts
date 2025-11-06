import { GridCell } from './Grid';
import { Building } from './Building';
import { Citizen } from './Citizen';

export enum IncomeSource {
  RESIDENTIAL_TAX = 'residential_tax',
  COMMERCIAL_TAX = 'commercial_tax',
  INDUSTRIAL_TAX = 'industrial_tax'
}

export enum ExpenseCategory {
  CONSTRUCTION = 'construction',
  MAINTENANCE = 'maintenance',
  SERVICES = 'services'
}

export interface GameState {
  grid: GridCell[][];
  buildings: Map<string, Building>;
  citizens: Map<string, Citizen>;
  budget: number;
  currentTime: number;
  simulationSpeed: number;
  isPaused: boolean;
}