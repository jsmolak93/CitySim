import { Citizen, CitizenNeeds, CitizenState } from '../models/Citizen';
import { Position } from '../models/Position';
import { BuildingType } from '../models/Building';
import { IEventSystem, GameEventTypes } from '../core/EventSystem';
import { ICityGrid } from '../core/CityGrid';

export interface ICitizenSystem {
  spawnCitizen(): Citizen | null;
  removeCitizen(id: string): void;
  updateCitizenNeeds(): void;
  calculateSatisfaction(): void;
  getAllCitizens(): Citizen[];
  getCitizenCount(): number;
  updateAllCitizens(deltaTime: number): void;
  getCitizensAt(position: Position): Citizen[];
  getAverageSatisfaction(): number;
  getHappyCitizenCount(): number;
  getUnhappyCitizenCount(): number;
  setMaxPopulation(max: number): void;
  getMaxPopulation(): number;
  getSatisfactionLevels(): Map<Position, number>;
  getSatisfactionByArea(topLeft: Position, bottomRight: Position): number;
  getCitizensByState(state: CitizenState): Citizen[];
  getPopulationDensity(): Map<Position, number>;
  getMigrationStatistics(): {
    immigrationRate: number;
    emigrationRate: number;
    netMigration: number;
    averageSatisfaction: number;
  };
  getNeedsBreakdown(): {
    housing: number;
    employment: number;
    services: number;
    safety: number;
  };
  attractCitizensFromImprovement(improvementType: 'housing' | 'employment' | 'services' | 'safety'): void;
  handleCityEvent(eventType: 'crime_increase' | 'crime_decrease' | 'service_improvement' | 'infrastructure_built', area?: Position): void;
}

export class CitizenService implements ICitizenSystem {
  private citizens: Map<string, Citizen> = new Map();
  private citizenIdCounter: number = 0;
  private spawnTimer: number = 0;
  private spawnInterval: number = 10; // Spawn attempt every 10 seconds
  private maxPopulation: number = 1000;

  constructor(
    private cityGrid: ICityGrid,
    private eventSystem: IEventSystem
  ) {
    // Subscribe to simulation updates
    this.eventSystem.subscribe(GameEventTypes.SIMULATION_UPDATE, (event) => {
      this.updateAllCitizens(event.data.deltaTime);
      this.handlePopulationGrowth(event.data.deltaTime);
    });

    // Subscribe to building events to update citizen needs
    this.eventSystem.subscribe(GameEventTypes.BUILDING_PLACED, () => {
      this.updateCitizenNeeds();
    });

    this.eventSystem.subscribe(GameEventTypes.BUILDING_REMOVED, () => {
      this.updateCitizenNeeds();
    });
  }

  spawnCitizen(): Citizen | null {
    if (this.citizens.size >= this.maxPopulation) {
      return null;
    }

    // Find available residential buildings
    const residentialPositions = this.findResidentialBuildings();
    if (residentialPositions.length === 0) {
      return null;
    }

    // Select random residential position
    const homePosition = residentialPositions[Math.floor(Math.random() * residentialPositions.length)];
    
    // Try to find workplace
    const workplace = this.findNearbyWorkplace(homePosition);
    
    // Create citizen
    const citizenId = this.generateCitizenId();
    const citizen = new Citizen(citizenId, homePosition, workplace);
    
    this.citizens.set(citizenId, citizen);
    
    // Emit citizen spawned event
    this.eventSystem.emit({
      type: GameEventTypes.CITIZEN_SPAWNED,
      data: { citizen },
      timestamp: Date.now()
    });

    return citizen;
  }

  removeCitizen(id: string): void {
    const citizen = this.citizens.get(id);
    if (!citizen) return;

    this.citizens.delete(id);
    
    // Emit citizen removed event
    this.eventSystem.emit({
      type: GameEventTypes.CITIZEN_REMOVED,
      data: { citizenId: id, citizen },
      timestamp: Date.now()
    });
  }

  updateCitizenNeeds(): void {
    for (const citizen of this.citizens.values()) {
      const needs = this.calculateCitizenNeeds(citizen);
      citizen.updateNeeds(needs.housing, needs.employment, needs.services, needs.safety);
    }
  }

  calculateSatisfaction(): void {
    for (const citizen of this.citizens.values()) {
      citizen.calculateSatisfaction();
    }
  }

  getAllCitizens(): Citizen[] {
    return Array.from(this.citizens.values());
  }

  getCitizenCount(): number {
    return this.citizens.size;
  }

  updateAllCitizens(deltaTime: number): void {
    for (const citizen of this.citizens.values()) {
      const oldLocation = { ...citizen.currentLocation };
      citizen.update(deltaTime);
      
      // Emit movement event if citizen moved
      if (oldLocation.x !== citizen.currentLocation.x || oldLocation.y !== citizen.currentLocation.y) {
        this.eventSystem.emit({
          type: GameEventTypes.CITIZEN_MOVED,
          data: { 
            citizenId: citizen.id, 
            from: oldLocation, 
            to: citizen.currentLocation 
          },
          timestamp: Date.now()
        });
      }
    }
  }

  getCitizensAt(position: Position): Citizen[] {
    return Array.from(this.citizens.values()).filter(citizen => 
      citizen.currentLocation.x === position.x && citizen.currentLocation.y === position.y
    );
  }

  private handlePopulationGrowth(deltaTime: number): void {
    this.spawnTimer += deltaTime;
    
    if (this.spawnTimer >= this.spawnInterval) {
      this.spawnTimer = 0;
      
      // Calculate city attractiveness for population growth
      const attractiveness = this.calculateCityAttractiveness();
      
      // Spawn new citizen based on attractiveness
      if (Math.random() < attractiveness) {
        this.spawnCitizen();
      }
      
      // Remove unhappy citizens
      this.removeUnhappyCitizens();
    }
  }

  private calculateCityAttractiveness(): number {
    if (this.citizens.size === 0) {
      return 0.1; // Base attractiveness for empty city
    }

    // Calculate average satisfaction
    const totalSatisfaction = Array.from(this.citizens.values())
      .reduce((sum, citizen) => sum + citizen.satisfaction, 0);
    const averageSatisfaction = totalSatisfaction / this.citizens.size;
    
    // Factor in available housing
    const residentialCount = this.findResidentialBuildings().length;
    const housingAvailability = Math.min(1, residentialCount / this.citizens.size);
    
    // Factor in employment opportunities
    const employmentCount = this.findEmploymentBuildings().length;
    const employmentAvailability = Math.min(1, employmentCount / this.citizens.size);
    
    // Factor in city services (commercial buildings)
    const servicesCount = this.findServiceBuildings().length;
    const servicesAvailability = Math.min(1, servicesCount / Math.max(1, this.citizens.size / 5));
    
    // Combine factors with weights
    const attractiveness = (
      averageSatisfaction * 0.4 +
      housingAvailability * 0.25 +
      employmentAvailability * 0.2 +
      servicesAvailability * 0.15
    );
    
    // Apply population pressure (less attractive as city gets crowded)
    const populationPressure = Math.max(0.1, 1 - (this.citizens.size / this.maxPopulation));
    
    return attractiveness * populationPressure * 0.4; // Max 40% chance when conditions are perfect
  }

  private removeUnhappyCitizens(): void {
    const unhappyCitizens = Array.from(this.citizens.values())
      .filter(citizen => citizen.isUnhappy());
    
    // Calculate migration rate based on how unhappy citizens are
    for (const citizen of unhappyCitizens) {
      const migrationChance = this.calculateMigrationChance(citizen);
      
      if (Math.random() < migrationChance) {
        // Emit migration event before removing
        this.eventSystem.emit({
          type: 'citizen.migrated',
          data: { 
            citizenId: citizen.id, 
            reason: 'dissatisfaction',
            satisfaction: citizen.satisfaction,
            needs: citizen.needs
          },
          timestamp: Date.now()
        });
        
        this.removeCitizen(citizen.id);
      }
    }
  }

  private calculateMigrationChance(citizen: Citizen): number {
    // Base migration chance increases as satisfaction decreases
    const baseMigrationRate = (1 - citizen.satisfaction) * 0.1; // Max 10% per check
    
    // Increase chance if specific needs are severely unmet
    let needsMultiplier = 1;
    if (citizen.needs.housing < 0.2) needsMultiplier += 0.5;
    if (citizen.needs.employment < 0.2) needsMultiplier += 0.3;
    if (citizen.needs.safety < 0.2) needsMultiplier += 0.4;
    if (citizen.needs.services < 0.2) needsMultiplier += 0.2;
    
    return Math.min(0.3, baseMigrationRate * needsMultiplier); // Cap at 30% per check
  }

  private findResidentialBuildings(): Position[] {
    const positions: Position[] = [];
    
    for (let x = 0; x < this.cityGrid.getWidth(); x++) {
      for (let y = 0; y < this.cityGrid.getHeight(); y++) {
        if (!this.cityGrid.isValidPosition(x, y)) continue;
        
        const cell = this.cityGrid.getCell(x, y);
        if (cell?.building?.type === BuildingType.RESIDENTIAL) {
          positions.push({ x, y });
        }
      }
    }
    
    return positions;
  }

  private findEmploymentBuildings(): Position[] {
    const positions: Position[] = [];
    
    for (let x = 0; x < this.cityGrid.getWidth(); x++) {
      for (let y = 0; y < this.cityGrid.getHeight(); y++) {
        if (!this.cityGrid.isValidPosition(x, y)) continue;
        
        const cell = this.cityGrid.getCell(x, y);
        if (cell?.building?.type === BuildingType.COMMERCIAL || 
            cell?.building?.type === BuildingType.INDUSTRIAL) {
          positions.push({ x, y });
        }
      }
    }
    
    return positions;
  }

  private findServiceBuildings(): Position[] {
    const positions: Position[] = [];
    
    for (let x = 0; x < this.cityGrid.getWidth(); x++) {
      for (let y = 0; y < this.cityGrid.getHeight(); y++) {
        if (!this.cityGrid.isValidPosition(x, y)) continue;
        
        const cell = this.cityGrid.getCell(x, y);
        if (cell?.building?.type === BuildingType.COMMERCIAL) {
          positions.push({ x, y });
        }
      }
    }
    
    return positions;
  }

  private findNearbyWorkplace(home: Position): Position | undefined {
    const searchRadius = 10;
    
    for (let dx = -searchRadius; dx <= searchRadius; dx++) {
      for (let dy = -searchRadius; dy <= searchRadius; dy++) {
        const x = home.x + dx;
        const y = home.y + dy;
        
        if (x < 0 || y < 0) continue;
        
        const cell = this.cityGrid.getCell(x, y);
        if (cell?.building?.type === BuildingType.COMMERCIAL || 
            cell?.building?.type === BuildingType.INDUSTRIAL) {
          return { x, y };
        }
      }
    }
    
    return undefined;
  }

  private calculateCitizenNeeds(citizen: Citizen): CitizenNeeds {
    // Calculate housing need based on home building quality and resources
    const housing = this.calculateHousingNeed(citizen);
    
    // Calculate employment need based on workplace availability and commute
    const employment = this.calculateEmploymentNeed(citizen);
    
    // Calculate services need based on nearby commercial buildings
    const services = this.calculateServicesNeed(citizen);
    
    // Calculate safety need (simplified - would integrate with crime system)
    const safety = this.calculateSafetyNeed(citizen);
    
    return { housing, employment, services, safety };
  }

  private calculateHousingNeed(citizen: Citizen): number {
    const homeCell = this.cityGrid.getCell(citizen.home.x, citizen.home.y);
    
    if (!homeCell?.building || homeCell.building.type !== BuildingType.RESIDENTIAL) {
      return 0.1; // Very poor housing if no residential building
    }
    
    // Base housing quality
    let housingQuality = 0.7;
    
    // Factor in resource availability
    if (homeCell.resources.hasPower) housingQuality += 0.15;
    if (homeCell.resources.hasWater) housingQuality += 0.15;
    
    // Factor in building efficiency
    housingQuality *= homeCell.building.efficiency;
    
    return Math.min(1, housingQuality);
  }

  private calculateEmploymentNeed(citizen: Citizen): number {
    if (!citizen.workplace) {
      // Look for nearby employment opportunities
      const nearbyJobs = this.findNearbyEmployment(citizen.home, 15);
      return nearbyJobs.length > 0 ? 0.4 : 0.1;
    }
    
    // Has workplace - calculate satisfaction based on commute and workplace quality
    const commuteDistance = this.calculateDistance(citizen.home, citizen.workplace);
    const workplaceCell = this.cityGrid.getCell(citizen.workplace.x, citizen.workplace.y);
    
    let employmentSatisfaction = 0.8;
    
    // Reduce satisfaction for long commutes
    if (commuteDistance > 10) employmentSatisfaction -= 0.2;
    if (commuteDistance > 20) employmentSatisfaction -= 0.3;
    
    // Factor in workplace building efficiency
    if (workplaceCell?.building) {
      employmentSatisfaction *= workplaceCell.building.efficiency;
    }
    
    return Math.max(0.1, employmentSatisfaction);
  }

  private calculateServicesNeed(citizen: Citizen): number {
    const searchRadius = 8;
    let commercialCount = 0;
    let totalEfficiency = 0;
    
    for (let dx = -searchRadius; dx <= searchRadius; dx++) {
      for (let dy = -searchRadius; dy <= searchRadius; dy++) {
        const x = citizen.currentLocation.x + dx;
        const y = citizen.currentLocation.y + dy;
        
        if (!this.cityGrid.isValidPosition(x, y)) continue;
        
        const cell = this.cityGrid.getCell(x, y);
        if (cell?.building?.type === BuildingType.COMMERCIAL) {
          commercialCount++;
          totalEfficiency += cell.building.efficiency;
        }
      }
    }
    
    if (commercialCount === 0) return 0.2;
    
    const averageEfficiency = totalEfficiency / commercialCount;
    const servicesSatisfaction = Math.min(1, (commercialCount / 3) * averageEfficiency);
    
    return Math.max(0.2, servicesSatisfaction);
  }

  private calculateSafetyNeed(citizen: Citizen): number {
    // Base safety level
    let safety = 0.5;
    
    // Look for nearby police stations
    const nearbyPolice = this.findNearbyPoliceStations(citizen.currentLocation, 10);
    safety += nearbyPolice.length * 0.2;
    
    // Factor in population density (higher density = more crime potential)
    const nearbyPopulation = this.getCitizensInRadius(citizen.currentLocation, 5).length;
    if (nearbyPopulation > 10) safety -= 0.1;
    if (nearbyPopulation > 20) safety -= 0.2;
    
    return Math.max(0.1, Math.min(1, safety));
  }

  private findNearbyEmployment(position: Position, radius: number): Position[] {
    const jobs: Position[] = [];
    
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        const x = position.x + dx;
        const y = position.y + dy;
        
        if (!this.cityGrid.isValidPosition(x, y)) continue;
        
        const cell = this.cityGrid.getCell(x, y);
        if (cell?.building?.type === BuildingType.COMMERCIAL || 
            cell?.building?.type === BuildingType.INDUSTRIAL) {
          jobs.push({ x, y });
        }
      }
    }
    
    return jobs;
  }

  private findNearbyPoliceStations(position: Position, radius: number): Position[] {
    const stations: Position[] = [];
    
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        const x = position.x + dx;
        const y = position.y + dy;
        
        if (!this.cityGrid.isValidPosition(x, y)) continue;
        
        const cell = this.cityGrid.getCell(x, y);
        if (cell?.building?.type === BuildingType.POLICE_STATION) {
          stations.push({ x, y });
        }
      }
    }
    
    return stations;
  }

  private getCitizensInRadius(position: Position, radius: number): Citizen[] {
    return Array.from(this.citizens.values()).filter(citizen => {
      const distance = this.calculateDistance(position, citizen.currentLocation);
      return distance <= radius;
    });
  }

  private calculateDistance(pos1: Position, pos2: Position): number {
    return Math.sqrt((pos1.x - pos2.x) ** 2 + (pos1.y - pos2.y) ** 2);
  }

  private calculateNearbyServices(position: Position): number {
    const searchRadius = 5;
    let commercialCount = 0;
    
    for (let dx = -searchRadius; dx <= searchRadius; dx++) {
      for (let dy = -searchRadius; dy <= searchRadius; dy++) {
        const x = position.x + dx;
        const y = position.y + dy;
        
        if (x < 0 || y < 0) continue;
        
        const cell = this.cityGrid.getCell(x, y);
        if (cell?.building?.type === BuildingType.COMMERCIAL) {
          commercialCount++;
        }
      }
    }
    
    return Math.min(1, commercialCount / 5); // Max satisfaction with 5+ commercial buildings nearby
  }

  private generateCitizenId(): string {
    return `citizen_${++this.citizenIdCounter}_${Date.now()}`;
  }

  // Public methods for city management
  getAverageSatisfaction(): number {
    if (this.citizens.size === 0) return 0;
    
    const totalSatisfaction = Array.from(this.citizens.values())
      .reduce((sum, citizen) => sum + citizen.satisfaction, 0);
    
    return totalSatisfaction / this.citizens.size;
  }

  getHappyCitizenCount(): number {
    return Array.from(this.citizens.values())
      .filter(citizen => citizen.isHappy()).length;
  }

  getUnhappyCitizenCount(): number {
    return Array.from(this.citizens.values())
      .filter(citizen => citizen.isUnhappy()).length;
  }

  setMaxPopulation(max: number): void {
    this.maxPopulation = Math.max(0, max);
  }

  getMaxPopulation(): number {
    return this.maxPopulation;
  }

  // Visual indicator methods for UI integration
  getSatisfactionLevels(): Map<Position, number> {
    const satisfactionMap = new Map<Position, number>();
    
    for (const citizen of this.citizens.values()) {
      const key = citizen.currentLocation;
      const existingSatisfaction = satisfactionMap.get(key) || 0;
      const citizenCount = this.getCitizensAt(key).length;
      
      // Average satisfaction for citizens at this location
      satisfactionMap.set(key, (existingSatisfaction + citizen.satisfaction) / citizenCount);
    }
    
    return satisfactionMap;
  }

  getSatisfactionByArea(topLeft: Position, bottomRight: Position): number {
    const citizensInArea = Array.from(this.citizens.values()).filter(citizen => 
      citizen.currentLocation.x >= topLeft.x && 
      citizen.currentLocation.x <= bottomRight.x &&
      citizen.currentLocation.y >= topLeft.y && 
      citizen.currentLocation.y <= bottomRight.y
    );
    
    if (citizensInArea.length === 0) return 0;
    
    const totalSatisfaction = citizensInArea.reduce((sum, citizen) => sum + citizen.satisfaction, 0);
    return totalSatisfaction / citizensInArea.length;
  }

  getCitizensByState(state: CitizenState): Citizen[] {
    return Array.from(this.citizens.values()).filter(citizen => citizen.state === state);
  }

  getPopulationDensity(): Map<Position, number> {
    const densityMap = new Map<Position, number>();
    
    for (const citizen of this.citizens.values()) {
      const pos = citizen.currentLocation;
      const current = densityMap.get(pos) || 0;
      densityMap.set(pos, current + 1);
    }
    
    return densityMap;
  }

  getMigrationStatistics(): {
    immigrationRate: number;
    emigrationRate: number;
    netMigration: number;
    averageSatisfaction: number;
  } {
    const averageSatisfaction = this.getAverageSatisfaction();
    const attractiveness = this.calculateCityAttractiveness();
    
    // Estimate rates based on current conditions
    const immigrationRate = attractiveness * 100; // Convert to percentage
    const emigrationRate = (1 - averageSatisfaction) * 20; // Unhappy citizens leave
    
    return {
      immigrationRate,
      emigrationRate,
      netMigration: immigrationRate - emigrationRate,
      averageSatisfaction
    };
  }

  getNeedsBreakdown(): {
    housing: number;
    employment: number;
    services: number;
    safety: number;
  } {
    if (this.citizens.size === 0) {
      return { housing: 0, employment: 0, services: 0, safety: 0 };
    }
    
    const totals = Array.from(this.citizens.values()).reduce(
      (acc, citizen) => ({
        housing: acc.housing + citizen.needs.housing,
        employment: acc.employment + citizen.needs.employment,
        services: acc.services + citizen.needs.services,
        safety: acc.safety + citizen.needs.safety
      }),
      { housing: 0, employment: 0, services: 0, safety: 0 }
    );
    
    const count = this.citizens.size;
    return {
      housing: totals.housing / count,
      employment: totals.employment / count,
      services: totals.services / count,
      safety: totals.safety / count
    };
  }

  // Methods for attracting citizens based on city improvements
  attractCitizensFromImprovement(improvementType: 'housing' | 'employment' | 'services' | 'safety'): void {
    // Bonus attraction when city improves
    const bonusAttractionChance = 0.1; // 10% bonus chance
    
    if (Math.random() < bonusAttractionChance) {
      const newCitizen = this.spawnCitizen();
      if (newCitizen) {
        this.eventSystem.emit({
          type: 'citizen.attracted',
          data: { 
            citizenId: newCitizen.id, 
            reason: improvementType,
            satisfaction: newCitizen.satisfaction
          },
          timestamp: Date.now()
        });
      }
    }
  }

  // Method to handle city events that affect satisfaction
  handleCityEvent(eventType: 'crime_increase' | 'crime_decrease' | 'service_improvement' | 'infrastructure_built', area?: Position): void {
    const affectedCitizens = area ? 
      this.getCitizensInRadius(area, 10) : 
      Array.from(this.citizens.values());
    
    for (const citizen of affectedCitizens) {
      switch (eventType) {
        case 'crime_increase':
          citizen.needs.safety = Math.max(0.1, citizen.needs.safety - 0.2);
          break;
        case 'crime_decrease':
          citizen.needs.safety = Math.min(1, citizen.needs.safety + 0.2);
          break;
        case 'service_improvement':
          citizen.needs.services = Math.min(1, citizen.needs.services + 0.1);
          break;
        case 'infrastructure_built':
          citizen.needs.housing = Math.min(1, citizen.needs.housing + 0.05);
          citizen.needs.services = Math.min(1, citizen.needs.services + 0.05);
          break;
      }
      
      citizen.satisfaction = citizen.calculateSatisfaction();
    }
  }
}