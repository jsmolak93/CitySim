import { IMoneySystem } from './MoneyService';
import { IBuildingSystem } from './BuildingService';
import { IEventSystem, GameEventTypes } from '../core/EventSystem';
import { Building } from '../models/Building';
import { Citizen } from '../models/Citizen';

export interface ICityManager {
  update(deltaTime: number): void;
  getBuildings(): Building[];
  getCitizens(): Citizen[];
  processMonthlyFinances(): void;
}

export class CityManager implements ICityManager {
  private lastMonthlyUpdate: number = 0;
  private monthlyInterval: number = 30000; // 30 seconds = 1 month in simulation
  private citizens: Map<string, Citizen> = new Map();

  constructor(
    private moneySystem: IMoneySystem,
    private buildingSystem: IBuildingSystem,
    private eventSystem: IEventSystem
  ) {
    this.lastMonthlyUpdate = Date.now();
    
    // Subscribe to simulation updates
    this.eventSystem.subscribe(GameEventTypes.SIMULATION_UPDATE, (event) => {
      this.update(event.data.deltaTime);
    });
  }

  update(deltaTime: number): void {
    const currentTime = Date.now();
    
    // Check if it's time for monthly financial processing
    if (currentTime - this.lastMonthlyUpdate >= this.monthlyInterval) {
      this.processMonthlyFinances();
      this.lastMonthlyUpdate = currentTime;
    }

    // Update money system
    this.moneySystem.update(deltaTime);
  }

  getBuildings(): Building[] {
    return this.buildingSystem.getAllBuildings();
  }

  getCitizens(): Citizen[] {
    return Array.from(this.citizens.values());
  }

  processMonthlyFinances(): void {
    const buildings = this.getBuildings();
    const citizens = this.getCitizens();
    
    this.moneySystem.processMonthlyFinances(buildings, citizens);
    
    // Emit event for UI updates
    this.eventSystem.emit({
      type: 'monthly_finances_processed',
      data: {
        buildingCount: buildings.length,
        citizenCount: citizens.length,
        currentBudget: this.moneySystem.getCurrentBudget(),
        debt: this.moneySystem.getDebt()
      },
      timestamp: Date.now()
    });
  }

  // Temporary method for citizen management (will be replaced by CitizenService)
  addCitizen(citizen: Citizen): void {
    this.citizens.set(citizen.id, citizen);
  }

  removeCitizen(citizenId: string): void {
    this.citizens.delete(citizenId);
  }
}