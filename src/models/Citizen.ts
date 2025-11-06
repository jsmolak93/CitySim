import { Position } from './Position';

export interface CitizenNeeds {
  housing: number;      // 0-1 scale, how well housing needs are met
  employment: number;   // 0-1 scale, employment satisfaction
  services: number;     // 0-1 scale, access to commercial services
  safety: number;       // 0-1 scale, safety from crime
}

export enum CitizenState {
  AT_HOME = 'at_home',
  AT_WORK = 'at_work',
  COMMUTING = 'commuting',
  SHOPPING = 'shopping',
  MOVING = 'moving'
}

export interface ICitizen {
  id: string;
  home: Position;
  workplace?: Position;
  needs: CitizenNeeds;
  satisfaction: number;
  currentLocation: Position;
  state: CitizenState;
  update(deltaTime: number): void;
  calculateSatisfaction(): number;
  canMove(): boolean;
}

export class Citizen implements ICitizen {
  public id: string;
  public home: Position;
  public workplace?: Position;
  public needs: CitizenNeeds;
  public satisfaction: number;
  public currentLocation: Position;
  public state: CitizenState;
  private moveTimer: number = 0;
  private moveInterval: number = 5; // Move every 5 seconds

  constructor(
    id: string,
    home: Position,
    workplace?: Position
  ) {
    this.id = id;
    this.home = home;
    this.workplace = workplace;
    this.currentLocation = { ...home };
    this.state = CitizenState.AT_HOME;
    
    // Initialize needs with default values
    this.needs = {
      housing: 0.8,     // Start with decent housing
      employment: workplace ? 0.7 : 0.2, // Higher if has workplace
      services: 0.5,    // Neutral services access
      safety: 0.6       // Moderate safety
    };
    
    this.satisfaction = this.calculateSatisfaction();
  }

  update(deltaTime: number): void {
    this.moveTimer += deltaTime;
    
    // Update citizen behavior based on time and state
    if (this.moveTimer >= this.moveInterval) {
      this.updateMovement();
      this.moveTimer = 0;
    }
    
    // Recalculate satisfaction periodically
    this.satisfaction = this.calculateSatisfaction();
  }

  calculateSatisfaction(): number {
    // Weighted average of all needs
    const weights = {
      housing: 0.3,
      employment: 0.3,
      services: 0.2,
      safety: 0.2
    };
    
    return (
      this.needs.housing * weights.housing +
      this.needs.employment * weights.employment +
      this.needs.services * weights.services +
      this.needs.safety * weights.safety
    );
  }

  canMove(): boolean {
    return this.state !== CitizenState.MOVING;
  }

  moveTo(destination: Position): void {
    if (!this.canMove()) return;
    
    this.state = CitizenState.MOVING;
    this.currentLocation = { ...destination };
    
    // Determine new state based on destination
    if (this.isAtHome(destination)) {
      this.state = CitizenState.AT_HOME;
    } else if (this.workplace && this.isAtWorkplace(destination)) {
      this.state = CitizenState.AT_WORK;
    } else {
      this.state = CitizenState.SHOPPING;
    }
  }

  private updateMovement(): void {
    if (!this.canMove()) return;
    
    // Simple movement logic based on current state
    switch (this.state) {
      case CitizenState.AT_HOME:
        if (this.workplace && Math.random() < 0.7) {
          this.moveTo(this.workplace);
        } else if (Math.random() < 0.3) {
          // Go shopping nearby
          this.moveToNearbyCommercial();
        }
        break;
        
      case CitizenState.AT_WORK:
        if (Math.random() < 0.6) {
          this.moveTo(this.home);
        } else if (Math.random() < 0.2) {
          this.moveToNearbyCommercial();
        }
        break;
        
      case CitizenState.SHOPPING:
        if (Math.random() < 0.8) {
          this.moveTo(this.home);
        }
        break;
    }
  }

  private isAtHome(position: Position): boolean {
    return position.x === this.home.x && position.y === this.home.y;
  }

  private isAtWorkplace(position: Position): boolean {
    return this.workplace ? 
      position.x === this.workplace.x && position.y === this.workplace.y : 
      false;
  }

  private moveToNearbyCommercial(): void {
    // Simple logic to move to a nearby commercial area
    // In a real implementation, this would query the city grid for commercial buildings
    const nearbyCommercial: Position = {
      x: this.currentLocation.x + (Math.random() > 0.5 ? 1 : -1),
      y: this.currentLocation.y + (Math.random() > 0.5 ? 1 : -1)
    };
    this.moveTo(nearbyCommercial);
  }

  updateNeeds(housing: number, employment: number, services: number, safety: number): void {
    this.needs.housing = Math.max(0, Math.min(1, housing));
    this.needs.employment = Math.max(0, Math.min(1, employment));
    this.needs.services = Math.max(0, Math.min(1, services));
    this.needs.safety = Math.max(0, Math.min(1, safety));
    
    this.satisfaction = this.calculateSatisfaction();
  }

  isHappy(): boolean {
    return this.satisfaction >= 0.7;
  }

  isUnhappy(): boolean {
    return this.satisfaction <= 0.3;
  }
}