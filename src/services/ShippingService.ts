import { Building } from '../models/Building';

export interface IShippingSystem {
  createSupplyChain(producer: Building, consumer: Building): void;
  calculateShippingCosts(): void;
  updateIndustrialTraffic(): void;
}