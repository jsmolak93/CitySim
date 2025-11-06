import { IResourceSystem } from '../services/ResourceService';
import { IEventSystem } from '../core/EventSystem';

export interface IResourceStatusDisplay {
  initialize(): void;
  update(): void;
  show(): void;
  hide(): void;
}

export class ResourceStatusDisplay implements IResourceStatusDisplay {
  private container: HTMLElement;
  private resourceSystem: IResourceSystem;
  private eventSystem: IEventSystem;
  private powerElement: HTMLElement;
  private waterElement: HTMLElement;
  private shortageElement: HTMLElement;

  constructor(
    container: HTMLElement,
    resourceSystem: IResourceSystem,
    eventSystem: IEventSystem
  ) {
    this.container = container;
    this.resourceSystem = resourceSystem;
    this.eventSystem = eventSystem;
    
    this.powerElement = document.createElement('div');
    this.waterElement = document.createElement('div');
    this.shortageElement = document.createElement('div');
  }

  initialize(): void {
    this.createStatusElements();
    this.setupEventListeners();
    this.update();
  }

  update(): void {
    const powerGrid = this.resourceSystem.calculatePowerGrid();
    const waterNetwork = this.resourceSystem.calculateWaterNetwork();
    const hasShortage = this.resourceSystem.hasResourceShortage();
    const shortageAreas = this.resourceSystem.getShortageAreas();

    // Update power status
    const powerBalance = powerGrid.totalGeneration - powerGrid.totalConsumption;
    const powerStatus = powerBalance >= 0 ? 'Sufficient' : 'Shortage';
    const powerColor = powerBalance >= 0 ? '#4CAF50' : '#F44336';
    
    this.powerElement.innerHTML = `
      <div style="color: ${powerColor}; font-weight: bold;">
        Power: ${powerStatus}
      </div>
      <div style="font-size: 12px;">
        Generation: ${powerGrid.totalGeneration}MW | 
        Consumption: ${powerGrid.totalConsumption}MW | 
        Balance: ${powerBalance}MW
      </div>
    `;

    // Update water status
    const waterBalance = waterNetwork.totalSupply - waterNetwork.totalDemand;
    const waterStatus = waterBalance >= 0 ? 'Sufficient' : 'Shortage';
    const waterColor = waterBalance >= 0 ? '#2196F3' : '#F44336';
    
    this.waterElement.innerHTML = `
      <div style="color: ${waterColor}; font-weight: bold;">
        Water: ${waterStatus}
      </div>
      <div style="font-size: 12px;">
        Supply: ${waterNetwork.totalSupply}L/s | 
        Demand: ${waterNetwork.totalDemand}L/s | 
        Balance: ${waterBalance}L/s
      </div>
    `;

    // Update shortage warnings
    if (hasShortage) {
      this.shortageElement.innerHTML = `
        <div style="color: #FF5722; font-weight: bold; background: #FFEBEE; padding: 8px; border-radius: 4px; margin-top: 8px;">
          ⚠️ Resource Shortage Alert
          <div style="font-size: 12px; margin-top: 4px;">
            ${shortageAreas.length} buildings affected
          </div>
        </div>
      `;
      this.shortageElement.style.display = 'block';
    } else {
      this.shortageElement.style.display = 'none';
    }
  }

  show(): void {
    this.container.style.display = 'block';
  }

  hide(): void {
    this.container.style.display = 'none';
  }

  private createStatusElements(): void {
    // Clear container
    this.container.innerHTML = '';
    
    // Create header
    const header = document.createElement('div');
    header.innerHTML = '<h3 style="margin: 0 0 10px 0; color: #333;">Resource Status</h3>';
    this.container.appendChild(header);

    // Style elements
    const elementStyle = 'margin: 8px 0; padding: 8px; border: 1px solid #ddd; border-radius: 4px; background: #f9f9f9;';
    
    this.powerElement.style.cssText = elementStyle;
    this.waterElement.style.cssText = elementStyle;
    this.shortageElement.style.cssText = elementStyle;

    // Add elements to container
    this.container.appendChild(this.powerElement);
    this.container.appendChild(this.waterElement);
    this.container.appendChild(this.shortageElement);

    // Style container
    this.container.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      width: 300px;
      background: white;
      border: 2px solid #ccc;
      border-radius: 8px;
      padding: 15px;
      box-shadow: 0 4px 8px rgba(0,0,0,0.1);
      font-family: Arial, sans-serif;
      z-index: 1000;
    `;
  }

  private setupEventListeners(): void {
    // Update display when resources change
    this.eventSystem.subscribe('simulation.update', () => {
      this.update();
    });

    this.eventSystem.subscribe('building.placed', () => {
      // Delay update to allow resource system to recalculate
      setTimeout(() => this.update(), 100);
    });

    this.eventSystem.subscribe('building.removed', () => {
      // Delay update to allow resource system to recalculate
      setTimeout(() => this.update(), 100);
    });

    this.eventSystem.subscribe('resource.shortage.power', () => {
      this.update();
    });

    this.eventSystem.subscribe('resource.shortage.water', () => {
      this.update();
    });
  }
}