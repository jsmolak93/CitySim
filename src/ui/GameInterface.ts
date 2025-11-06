import { Position } from '../models/Position';
import { BuildingType } from '../models/Building';
import { IBuildingSystem, PlacementResult } from '../services/BuildingService';
import { IMapRenderer, OverlayType } from './MapRenderer';
import { IResourceSystem } from '../services/ResourceService';
import { IEventSystem } from '../core/EventSystem';

export interface IGameInterface {
  initialize(): void;
  render(): void;
  handleUserInput(input: UserInput): void;
  showMessage(message: string, type: MessageType): void;
  selectBuildingType(buildingType: BuildingType): void;
  clearSelection(): void;
  showResourceShortageWarning(shortageType: 'power' | 'water', affectedAreas: Position[]): void;
  toggleResourceOverlay(): void;
}

export interface UserInput {
  type: InputType;
  position?: Position;
  buildingType?: BuildingType;
  data?: any;
}

export enum InputType {
  PLACE_BUILDING = 'place_building',
  REMOVE_BUILDING = 'remove_building',
  BUILD_ROAD = 'build_road',
  SET_ZONE = 'set_zone',
  PAUSE_SIMULATION = 'pause_simulation',
  RESUME_SIMULATION = 'resume_simulation',
  SELECT_BUILDING_TYPE = 'select_building_type',
  CLEAR_SELECTION = 'clear_selection',
  TOGGLE_RESOURCE_OVERLAY = 'toggle_resource_overlay'
}

export enum MessageType {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  SUCCESS = 'success'
}

export class GameInterface implements IGameInterface {
  private buildingSystem: IBuildingSystem;
  private mapRenderer: IMapRenderer;
  private resourceSystem: IResourceSystem;
  private eventSystem: IEventSystem;
  private selectedBuildingType?: BuildingType;
  private messageContainer: HTMLElement;
  private resourceOverlayActive: boolean = false;
  private activeShortageWarnings: Set<string> = new Set();

  constructor(
    buildingSystem: IBuildingSystem,
    mapRenderer: IMapRenderer,
    resourceSystem: IResourceSystem,
    eventSystem: IEventSystem,
    messageContainer: HTMLElement
  ) {
    this.buildingSystem = buildingSystem;
    this.mapRenderer = mapRenderer;
    this.resourceSystem = resourceSystem;
    this.eventSystem = eventSystem;
    this.messageContainer = messageContainer;
  }

  initialize(): void {
    this.setupEventListeners();
    this.setupResourceEventListeners();
    this.render();
  }

  render(): void {
    // Render is handled by the map renderer
    this.mapRenderer.renderGrid([]);
  }

  handleUserInput(input: UserInput): void {
    switch (input.type) {
      case InputType.SELECT_BUILDING_TYPE:
        if (input.buildingType) {
          this.selectBuildingType(input.buildingType);
        }
        break;

      case InputType.PLACE_BUILDING:
        if (input.position && this.selectedBuildingType) {
          this.handleBuildingPlacement(input.position, this.selectedBuildingType);
        }
        break;

      case InputType.REMOVE_BUILDING:
        if (input.position) {
          this.handleBuildingRemoval(input.position);
        }
        break;

      case InputType.CLEAR_SELECTION:
        this.clearSelection();
        break;

      case InputType.TOGGLE_RESOURCE_OVERLAY:
        this.toggleResourceOverlay();
        break;

      default:
        console.warn(`Unhandled input type: ${input.type}`);
    }
  }

  selectBuildingType(buildingType: BuildingType): void {
    this.selectedBuildingType = buildingType;
    
    // Get available placement locations
    const availableLocations = this.buildingSystem.getAvailablePlacementLocations(buildingType);
    
    if (availableLocations.length === 0) {
      this.showMessage(
        `No available locations for ${buildingType} building. Check budget and available space.`,
        MessageType.WARNING
      );
      return;
    }

    // Show visual feedback for available placements
    this.mapRenderer.showAvailablePlacements(availableLocations, buildingType);
    
    this.showMessage(
      `Selected ${buildingType} building. Click on a highlighted location to place it.`,
      MessageType.INFO
    );
  }

  clearSelection(): void {
    this.selectedBuildingType = undefined;
    this.mapRenderer.hideAvailablePlacements();
    this.showMessage('Selection cleared.', MessageType.INFO);
  }

  showMessage(message: string, type: MessageType): void {
    const messageElement = document.createElement('div');
    messageElement.className = `message message-${type}`;
    messageElement.textContent = message;
    
    // Style the message based on type
    messageElement.style.padding = '10px';
    messageElement.style.margin = '5px 0';
    messageElement.style.borderRadius = '4px';
    messageElement.style.fontSize = '14px';
    
    switch (type) {
      case MessageType.ERROR:
        messageElement.style.backgroundColor = '#ffebee';
        messageElement.style.color = '#c62828';
        messageElement.style.border = '1px solid #ef5350';
        break;
      case MessageType.WARNING:
        messageElement.style.backgroundColor = '#fff3e0';
        messageElement.style.color = '#ef6c00';
        messageElement.style.border = '1px solid #ff9800';
        break;
      case MessageType.SUCCESS:
        messageElement.style.backgroundColor = '#e8f5e8';
        messageElement.style.color = '#2e7d32';
        messageElement.style.border = '1px solid #4caf50';
        break;
      case MessageType.INFO:
      default:
        messageElement.style.backgroundColor = '#e3f2fd';
        messageElement.style.color = '#1565c0';
        messageElement.style.border = '1px solid #2196f3';
        break;
    }

    // Add to message container
    this.messageContainer.appendChild(messageElement);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      if (messageElement.parentNode) {
        messageElement.parentNode.removeChild(messageElement);
      }
    }, 5000);
  }

  private handleBuildingPlacement(position: Position, buildingType: BuildingType): void {
    const result: PlacementResult = this.buildingSystem.placeBuilding(buildingType, position);
    
    if (result.success) {
      this.showMessage(
        `${buildingType} building placed successfully! Cost: $${result.costDeducted}`,
        MessageType.SUCCESS
      );
      
      // Update available placements after successful placement
      if (this.selectedBuildingType) {
        const availableLocations = this.buildingSystem.getAvailablePlacementLocations(this.selectedBuildingType);
        this.mapRenderer.showAvailablePlacements(availableLocations, this.selectedBuildingType);
      }
    } else {
      this.showMessage(
        `Failed to place building: ${result.error}`,
        MessageType.ERROR
      );
    }
  }

  private handleBuildingRemoval(position: Position): void {
    const success = this.buildingSystem.removeBuilding(position);
    
    if (success) {
      this.showMessage('Building removed successfully!', MessageType.SUCCESS);
      
      // Update available placements after removal
      if (this.selectedBuildingType) {
        const availableLocations = this.buildingSystem.getAvailablePlacementLocations(this.selectedBuildingType);
        this.mapRenderer.showAvailablePlacements(availableLocations, this.selectedBuildingType);
      }
    } else {
      this.showMessage('Failed to remove building: No building found at this location.', MessageType.ERROR);
    }
  }

  private setupEventListeners(): void {
    // Event listeners would be set up here for mouse clicks, keyboard input, etc.
    // This is a placeholder for the actual implementation
  }

  getCurrentBudget(): number {
    return this.buildingSystem.getCurrentBudget();
  }

  getSelectedBuildingType(): BuildingType | undefined {
    return this.selectedBuildingType;
  }

  showResourceShortageWarning(shortageType: 'power' | 'water', affectedAreas: Position[]): void {
    const warningKey = `${shortageType}_shortage`;
    
    // Avoid duplicate warnings
    if (this.activeShortageWarnings.has(warningKey)) {
      return;
    }
    
    this.activeShortageWarnings.add(warningKey);
    
    const resourceName = shortageType === 'power' ? 'Power' : 'Water';
    const message = `${resourceName} shortage detected! ${affectedAreas.length} buildings affected. Consider building more ${shortageType === 'power' ? 'power plants' : 'water treatment facilities'}.`;
    
    this.showMessage(message, MessageType.WARNING);
    
    // Highlight affected areas on the map
    this.mapRenderer.highlightCells(affectedAreas);
    
    // Auto-clear warning after 10 seconds
    setTimeout(() => {
      this.activeShortageWarnings.delete(warningKey);
      this.mapRenderer.clearHighlights();
    }, 10000);
  }

  toggleResourceOverlay(): void {
    this.resourceOverlayActive = !this.resourceOverlayActive;
    
    if (this.resourceOverlayActive) {
      this.mapRenderer.renderOverlay(OverlayType.RESOURCES);
      this.showMessage('Resource overlay enabled. Red areas lack power, blue areas lack water.', MessageType.INFO);
    } else {
      this.mapRenderer.renderOverlay(OverlayType.NONE);
      this.showMessage('Resource overlay disabled.', MessageType.INFO);
    }
  }

  private setupResourceEventListeners(): void {
    // Listen for resource shortage events
    this.eventSystem.subscribe('resource.shortage.power', (event) => {
      const { affectedAreas } = event.data;
      this.showResourceShortageWarning('power', affectedAreas);
    });

    this.eventSystem.subscribe('resource.shortage.water', (event) => {
      const { affectedAreas } = event.data;
      this.showResourceShortageWarning('water', affectedAreas);
    });

    // Listen for building efficiency reduction events
    this.eventSystem.subscribe('building.efficiency.reduced', (event) => {
      const { position, reason } = event.data;
      const resourceType = reason === 'power_shortage' ? 'power' : 'water';
      const message = `Building at (${position.x}, ${position.y}) operating at reduced efficiency due to ${resourceType} shortage.`;
      this.showMessage(message, MessageType.WARNING);
    });
  }
}