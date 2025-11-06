export interface GameEvent {
  type: string;
  data: any;
  timestamp: number;
}

export type EventHandler = (event: GameEvent) => void;

export interface IEventSystem {
  subscribe(eventType: string, handler: EventHandler): void;
  unsubscribe(eventType: string, handler: EventHandler): void;
  emit(event: GameEvent): void;
  clear(): void;
  getSubscriberCount(eventType: string): number;
}

export class EventSystem implements IEventSystem {
  private handlers: Map<string, Set<EventHandler>> = new Map();
  private eventQueue: GameEvent[] = [];
  private isProcessing: boolean = false;

  subscribe(eventType: string, handler: EventHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, new Set());
    }
    
    this.handlers.get(eventType)!.add(handler);
  }

  unsubscribe(eventType: string, handler: EventHandler): void {
    const handlers = this.handlers.get(eventType);
    if (handlers) {
      handlers.delete(handler);
      
      // Clean up empty handler sets
      if (handlers.size === 0) {
        this.handlers.delete(eventType);
      }
    }
  }

  emit(event: GameEvent): void {
    // Add to queue to prevent recursive event handling issues
    this.eventQueue.push(event);
    
    if (!this.isProcessing) {
      this.processEventQueue();
    }
  }

  private processEventQueue(): void {
    this.isProcessing = true;
    
    while (this.eventQueue.length > 0) {
      const event = this.eventQueue.shift()!;
      this.processEvent(event);
    }
    
    this.isProcessing = false;
  }

  private processEvent(event: GameEvent): void {
    const handlers = this.handlers.get(event.type);
    
    if (handlers) {
      // Create a copy of handlers to avoid issues if handlers are modified during iteration
      const handlersCopy = Array.from(handlers);
      
      for (const handler of handlersCopy) {
        try {
          handler(event);
        } catch (error) {
          console.error(`Error in event handler for ${event.type}:`, error);
        }
      }
    }
  }

  clear(): void {
    this.handlers.clear();
    this.eventQueue.length = 0;
  }

  getSubscriberCount(eventType: string): number {
    const handlers = this.handlers.get(eventType);
    return handlers ? handlers.size : 0;
  }

  getAllEventTypes(): string[] {
    return Array.from(this.handlers.keys());
  }
}

// Core game event types
export const GameEventTypes = {
  // Simulation events
  SIMULATION_STARTED: 'simulation.started',
  SIMULATION_PAUSED: 'simulation.paused',
  SIMULATION_RESUMED: 'simulation.resumed',
  SIMULATION_STOPPED: 'simulation.stopped',
  SIMULATION_SPEED_CHANGED: 'simulation.speedChanged',
  SIMULATION_UPDATE: 'simulation.update',
  
  // Building events
  BUILDING_PLACED: 'building.placed',
  BUILDING_REMOVED: 'building.removed',
  BUILDING_UPGRADED: 'building.upgraded',
  
  // Citizen events
  CITIZEN_SPAWNED: 'citizen.spawned',
  CITIZEN_REMOVED: 'citizen.removed',
  CITIZEN_MOVED: 'citizen.moved',
  
  // Resource events
  POWER_SHORTAGE: 'resource.powerShortage',
  WATER_SHORTAGE: 'resource.waterShortage',
  RESOURCE_UPDATED: 'resource.updated',
  
  // Economic events
  BUDGET_CHANGED: 'economy.budgetChanged',
  TAX_COLLECTED: 'economy.taxCollected',
  EXPENSE_INCURRED: 'economy.expenseIncurred',
  
  // Infrastructure events
  ROAD_BUILT: 'infrastructure.roadBuilt',
  POWER_LINE_BUILT: 'infrastructure.powerLineBuilt',
  TRAFFIC_UPDATED: 'infrastructure.trafficUpdated',
  
  // Zone events
  ZONE_DESIGNATED: 'zone.designated',
  PROPERTY_VALUE_CHANGED: 'zone.propertyValueChanged',
  
  // Crime events
  CRIME_UPDATED: 'crime.updated',
  POLICE_DEPLOYED: 'crime.policeDeployed',
  
  // UI events
  UI_BUILDING_SELECTED: 'ui.buildingSelected',
  UI_CELL_CLICKED: 'ui.cellClicked',
  UI_OVERLAY_CHANGED: 'ui.overlayChanged'
} as const;