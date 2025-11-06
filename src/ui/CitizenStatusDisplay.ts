import { ICitizenSystem } from '../services/CitizenService';
import { IEventSystem, GameEventTypes } from '../core/EventSystem';

export interface ICitizenStatusDisplay {
  initialize(): void;
  update(): void;
  showSatisfactionBreakdown(): void;
  showMigrationStatistics(): void;
  showPopulationOverview(): void;
}

export class CitizenStatusDisplay implements ICitizenStatusDisplay {
  private citizenService: ICitizenSystem;
  private eventSystem: IEventSystem;
  private container: HTMLElement;
  private updateInterval: number = 2000; // Update every 2 seconds
  private lastUpdate: number = 0;

  constructor(
    citizenService: ICitizenSystem,
    eventSystem: IEventSystem,
    container: HTMLElement
  ) {
    this.citizenService = citizenService;
    this.eventSystem = eventSystem;
    this.container = container;
  }

  initialize(): void {
    this.setupEventListeners();
    this.createUI();
    this.update();
  }

  update(): void {
    const now = Date.now();
    if (now - this.lastUpdate < this.updateInterval) {
      return;
    }
    
    this.lastUpdate = now;
    this.updatePopulationOverview();
    this.updateSatisfactionBreakdown();
    this.updateMigrationStatistics();
  }

  showSatisfactionBreakdown(): void {
    const breakdown = this.citizenService.getNeedsBreakdown();
    const satisfactionElement = document.getElementById('satisfaction-breakdown');
    
    if (satisfactionElement) {
      satisfactionElement.innerHTML = `
        <h4>Citizen Needs</h4>
        <div class="needs-grid">
          <div class="need-item">
            <span class="need-label">Housing:</span>
            <div class="need-bar">
              <div class="need-fill" style="width: ${breakdown.housing * 100}%; background-color: ${this.getNeedColor(breakdown.housing)}"></div>
            </div>
            <span class="need-value">${Math.round(breakdown.housing * 100)}%</span>
          </div>
          <div class="need-item">
            <span class="need-label">Employment:</span>
            <div class="need-bar">
              <div class="need-fill" style="width: ${breakdown.employment * 100}%; background-color: ${this.getNeedColor(breakdown.employment)}"></div>
            </div>
            <span class="need-value">${Math.round(breakdown.employment * 100)}%</span>
          </div>
          <div class="need-item">
            <span class="need-label">Services:</span>
            <div class="need-bar">
              <div class="need-fill" style="width: ${breakdown.services * 100}%; background-color: ${this.getNeedColor(breakdown.services)}"></div>
            </div>
            <span class="need-value">${Math.round(breakdown.services * 100)}%</span>
          </div>
          <div class="need-item">
            <span class="need-label">Safety:</span>
            <div class="need-bar">
              <div class="need-fill" style="width: ${breakdown.safety * 100}%; background-color: ${this.getNeedColor(breakdown.safety)}"></div>
            </div>
            <span class="need-value">${Math.round(breakdown.safety * 100)}%</span>
          </div>
        </div>
      `;
    }
  }

  showMigrationStatistics(): void {
    const stats = this.citizenService.getMigrationStatistics();
    const migrationElement = document.getElementById('migration-statistics');
    
    if (migrationElement) {
      migrationElement.innerHTML = `
        <h4>Migration Statistics</h4>
        <div class="migration-stats">
          <div class="stat-item">
            <span class="stat-label">Immigration Rate:</span>
            <span class="stat-value ${stats.immigrationRate > 5 ? 'positive' : 'neutral'}">${stats.immigrationRate.toFixed(1)}%</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">Emigration Rate:</span>
            <span class="stat-value ${stats.emigrationRate > 5 ? 'negative' : 'neutral'}">${stats.emigrationRate.toFixed(1)}%</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">Net Migration:</span>
            <span class="stat-value ${stats.netMigration > 0 ? 'positive' : stats.netMigration < 0 ? 'negative' : 'neutral'}">${stats.netMigration > 0 ? '+' : ''}${stats.netMigration.toFixed(1)}%</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">Average Satisfaction:</span>
            <span class="stat-value ${this.getSatisfactionClass(stats.averageSatisfaction)}">${Math.round(stats.averageSatisfaction * 100)}%</span>
          </div>
        </div>
      `;
    }
  }

  showPopulationOverview(): void {
    const totalPopulation = this.citizenService.getCitizenCount();
    const maxPopulation = this.citizenService.getMaxPopulation();
    const happyCitizens = this.citizenService.getHappyCitizenCount();
    const unhappyCitizens = this.citizenService.getUnhappyCitizenCount();
    const averageSatisfaction = this.citizenService.getAverageSatisfaction();

    const overviewElement = document.getElementById('population-overview');
    
    if (overviewElement) {
      overviewElement.innerHTML = `
        <h4>Population Overview</h4>
        <div class="population-stats">
          <div class="stat-row">
            <span class="stat-label">Total Population:</span>
            <span class="stat-value">${totalPopulation} / ${maxPopulation}</span>
          </div>
          <div class="population-bar">
            <div class="population-fill" style="width: ${(totalPopulation / maxPopulation) * 100}%"></div>
          </div>
          <div class="stat-row">
            <span class="stat-label">Happy Citizens:</span>
            <span class="stat-value positive">${happyCitizens} (${totalPopulation > 0 ? Math.round((happyCitizens / totalPopulation) * 100) : 0}%)</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Unhappy Citizens:</span>
            <span class="stat-value negative">${unhappyCitizens} (${totalPopulation > 0 ? Math.round((unhappyCitizens / totalPopulation) * 100) : 0}%)</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Average Satisfaction:</span>
            <span class="stat-value ${this.getSatisfactionClass(averageSatisfaction)}">${Math.round(averageSatisfaction * 100)}%</span>
          </div>
        </div>
      `;
    }
  }

  private setupEventListeners(): void {
    // Listen for citizen events to trigger updates
    this.eventSystem.subscribe(GameEventTypes.CITIZEN_SPAWNED, () => {
      this.update();
    });

    this.eventSystem.subscribe(GameEventTypes.CITIZEN_REMOVED, () => {
      this.update();
    });

    this.eventSystem.subscribe('citizen.migrated', () => {
      this.update();
    });

    this.eventSystem.subscribe('citizen.attracted', () => {
      this.update();
    });

    // Listen for simulation updates
    this.eventSystem.subscribe(GameEventTypes.SIMULATION_UPDATE, () => {
      this.update();
    });
  }

  private createUI(): void {
    this.container.innerHTML = `
      <div class="citizen-status-panel">
        <div id="population-overview" class="status-section"></div>
        <div id="satisfaction-breakdown" class="status-section"></div>
        <div id="migration-statistics" class="status-section"></div>
      </div>
    `;

    // Add CSS styles
    this.addStyles();
  }

  private addStyles(): void {
    const style = document.createElement('style');
    style.textContent = `
      .citizen-status-panel {
        background: #f5f5f5;
        border: 1px solid #ddd;
        border-radius: 8px;
        padding: 15px;
        margin: 10px 0;
        font-family: Arial, sans-serif;
      }

      .status-section {
        margin-bottom: 20px;
        padding: 10px;
        background: white;
        border-radius: 4px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      }

      .status-section h4 {
        margin: 0 0 10px 0;
        color: #333;
        font-size: 16px;
        border-bottom: 2px solid #007bff;
        padding-bottom: 5px;
      }

      .needs-grid {
        display: grid;
        gap: 8px;
      }

      .need-item {
        display: grid;
        grid-template-columns: 80px 1fr 50px;
        align-items: center;
        gap: 10px;
      }

      .need-label {
        font-size: 12px;
        font-weight: bold;
        color: #555;
      }

      .need-bar {
        height: 16px;
        background: #e0e0e0;
        border-radius: 8px;
        overflow: hidden;
        position: relative;
      }

      .need-fill {
        height: 100%;
        transition: width 0.3s ease;
      }

      .need-value {
        font-size: 12px;
        font-weight: bold;
        text-align: right;
      }

      .migration-stats, .population-stats {
        display: grid;
        gap: 8px;
      }

      .stat-item, .stat-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 4px 0;
      }

      .stat-label {
        font-size: 12px;
        color: #555;
      }

      .stat-value {
        font-size: 12px;
        font-weight: bold;
      }

      .stat-value.positive {
        color: #4caf50;
      }

      .stat-value.negative {
        color: #f44336;
      }

      .stat-value.neutral {
        color: #666;
      }

      .population-bar {
        height: 12px;
        background: #e0e0e0;
        border-radius: 6px;
        overflow: hidden;
        margin: 5px 0;
      }

      .population-fill {
        height: 100%;
        background: linear-gradient(90deg, #4caf50, #8bc34a);
        transition: width 0.3s ease;
      }
    `;
    
    document.head.appendChild(style);
  }

  private updatePopulationOverview(): void {
    this.showPopulationOverview();
  }

  private updateSatisfactionBreakdown(): void {
    this.showSatisfactionBreakdown();
  }

  private updateMigrationStatistics(): void {
    this.showMigrationStatistics();
  }

  private getNeedColor(value: number): string {
    if (value < 0.3) return '#f44336'; // Red
    if (value < 0.6) return '#ff9800'; // Orange
    if (value < 0.8) return '#ffeb3b'; // Yellow
    return '#4caf50'; // Green
  }

  private getSatisfactionClass(satisfaction: number): string {
    if (satisfaction >= 0.7) return 'positive';
    if (satisfaction <= 0.3) return 'negative';
    return 'neutral';
  }
}