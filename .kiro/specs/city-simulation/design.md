# City Simulation Design Document

## Overview

The City Simulation System is a comprehensive urban management simulation built using a modular, event-driven architecture. The system consists of multiple interconnected subsystems that manage different aspects of city life, all coordinated by a central simulation engine that processes time-based updates and user interactions.

The architecture follows a Model-View-Controller (MVC) pattern with additional service layers for complex business logic. The system is designed to be extensible, allowing for future additions of new building types, systems, and features.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    UI[User Interface Layer]
    Controller[Controller Layer]
    Engine[Simulation Engine]
    
    subgraph "Core Systems"
        Grid[City Grid Manager]
        Time[Time Manager]
        Events[Event System]
    end
    
    subgraph "Domain Systems"
        Buildings[Building System]
        Citizens[Citizen System]
        Resources[Resource System]
        Transport[Transportation System]
        Money[Money System]
        Crime[Crime System]
        Zones[Zoning System]
        Shipping[Shipping System]
    end
    
    subgraph "Data Layer"
        State[Game State]
        Persistence[Save/Load System]
    end
    
    UI --> Controller
    Controller --> Engine
    Engine --> Grid
    Engine --> Time
    Engine --> Events
    
    Events --> Buildings
    Events --> Citizens
    Events --> Resources
    Events --> Transport
    Events --> Money
    Events --> Crime
    Events --> Zones
    Events --> Shipping
    
    Buildings --> State
    Citizens --> State
    Resources --> State
    Transport --> State
    Money --> State
    Crime --> State
    Zones --> State
    Shipping --> State
    
    State --> Persistence
```

### System Components

1. **Simulation Engine**: Central coordinator that manages time progression and system updates
2. **City Grid Manager**: Handles spatial relationships and grid-based operations
3. **Event System**: Manages communication between different subsystems
4. **Domain Systems**: Specialized managers for different aspects of city simulation
5. **User Interface Layer**: Handles user input and visual representation
6. **Data Layer**: Manages game state persistence and data integrity

## Components and Interfaces

### Core Interfaces

```typescript
interface ISimulationEngine {
    start(): void;
    pause(): void;
    resume(): void;
    setSpeed(multiplier: number): void;
    update(deltaTime: number): void;
}

interface ICityGrid {
    getCell(x: number, y: number): GridCell;
    isValidPosition(x: number, y: number): boolean;
    placeBuilding(building: Building, x: number, y: number): boolean;
    removeBuilding(x: number, y: number): boolean;
}

interface IEventSystem {
    subscribe(eventType: string, handler: EventHandler): void;
    unsubscribe(eventType: string, handler: EventHandler): void;
    emit(event: GameEvent): void;
}
```

### Building System

The building system manages all structures in the city, including residential, commercial, and industrial buildings, as well as infrastructure like power plants and police stations.

```typescript
interface IBuilding {
    id: string;
    type: BuildingType;
    position: Position;
    powerConsumption: number;
    waterConsumption: number;
    cost: number;
    maintenanceCost: number;
    update(deltaTime: number): void;
}

interface IBuildingSystem {
    placeBuilding(type: BuildingType, position: Position): boolean;
    removeBuilding(position: Position): boolean;
    getBuildingsInRadius(center: Position, radius: number): Building[];
    updateAllBuildings(deltaTime: number): void;
}
```

### Citizen System

Manages the population simulation, including citizen needs, movement, and satisfaction.

```typescript
interface ICitizen {
    id: string;
    home: Position;
    workplace: Position;
    needs: CitizenNeeds;
    satisfaction: number;
    update(deltaTime: number): void;
}

interface ICitizenSystem {
    spawnCitizen(): Citizen;
    removeCitizen(id: string): void;
    updateCitizenNeeds(): void;
    calculateSatisfaction(): void;
}
```

### Resource System

Handles power, water, and waste management across the city.

```typescript
interface IResourceSystem {
    calculatePowerGrid(): PowerGrid;
    calculateWaterNetwork(): WaterNetwork;
    getResourceStatus(position: Position): ResourceStatus;
    updateResourceDistribution(): void;
}
```

### Transportation System

Manages roads, traffic flow, and power line distribution.

```typescript
interface ITransportationSystem {
    buildRoad(start: Position, end: Position): boolean;
    buildPowerLine(start: Position, end: Position): boolean;
    calculateTraffic(): TrafficData;
    updateTrafficFlow(deltaTime: number): void;
}
```

### Money System

Tracks all financial aspects of the city including taxes, expenses, and budget management.

```typescript
interface IMoneySystem {
    getCurrentBudget(): number;
    addIncome(amount: number, source: IncomeSource): void;
    addExpense(amount: number, category: ExpenseCategory): void;
    calculateTaxRevenue(): number;
    canAfford(cost: number): boolean;
}
```

### Crime System

Manages crime calculation and police effectiveness throughout the city.

```typescript
interface ICrimeSystem {
    calculateCrimeScore(position: Position): number;
    updateCrimeMap(): void;
    getPoliceInfluence(position: Position): number;
}
```

### Zoning System

Handles land zoning and property value calculations.

```typescript
interface IZoningSystem {
    setZone(area: Area, zoneType: ZoneType): void;
    calculatePropertyValues(): void;
    updateZoneDevelopment(): void;
}
```

### Shipping System

Manages industrial supply chains and connections to neighboring cities.

```typescript
interface IShippingSystem {
    createSupplyChain(producer: Building, consumer: Building): void;
    calculateShippingCosts(): void;
    updateIndustrialTraffic(): void;
}
```

## Data Models

### Core Data Structures

```typescript
type Position = {
    x: number;
    y: number;
};

type GridCell = {
    position: Position;
    building?: Building;
    zone?: ZoneType;
    hasRoad: boolean;
    hasPowerLine: boolean;
    resources: ResourceStatus;
};

type Building = {
    id: string;
    type: BuildingType;
    position: Position;
    level: number;
    powerConsumption: number;
    waterConsumption: number;
    cost: number;
    maintenanceCost: number;
    efficiency: number;
};

type Citizen = {
    id: string;
    home: Position;
    workplace?: Position;
    needs: CitizenNeeds;
    satisfaction: number;
    currentLocation: Position;
};

type ResourceStatus = {
    hasPower: boolean;
    hasWater: boolean;
    powerCapacity: number;
    waterCapacity: number;
};

type GameState = {
    grid: GridCell[][];
    buildings: Map<string, Building>;
    citizens: Map<string, Citizen>;
    budget: number;
    currentTime: number;
    simulationSpeed: number;
    isPaused: boolean;
};
```

### Enumerations

```typescript
enum BuildingType {
    RESIDENTIAL = 'residential',
    COMMERCIAL = 'commercial',
    INDUSTRIAL = 'industrial',
    POWER_PLANT = 'power_plant',
    WATER_TREATMENT = 'water_treatment',
    POLICE_STATION = 'police_station'
}

enum ZoneType {
    RESIDENTIAL = 'residential',
    COMMERCIAL = 'commercial',
    INDUSTRIAL = 'industrial',
    UNZONED = 'unzoned'
}

enum IncomeSource {
    RESIDENTIAL_TAX = 'residential_tax',
    COMMERCIAL_TAX = 'commercial_tax',
    INDUSTRIAL_TAX = 'industrial_tax'
}

enum ExpenseCategory {
    CONSTRUCTION = 'construction',
    MAINTENANCE = 'maintenance',
    SERVICES = 'services'
}
```

## Error Handling

### Error Categories

1. **User Input Errors**: Invalid building placement, insufficient funds
2. **System Errors**: Resource calculation failures, pathfinding errors
3. **Data Integrity Errors**: Corrupted save files, invalid game states

### Error Handling Strategy

```typescript
class SimulationError extends Error {
    constructor(
        message: string,
        public category: ErrorCategory,
        public recoverable: boolean = true
    ) {
        super(message);
    }
}

interface IErrorHandler {
    handleError(error: SimulationError): void;
    logError(error: Error): void;
    showUserMessage(message: string, type: MessageType): void;
}
```

### Recovery Mechanisms

- **Graceful Degradation**: Systems continue operating with reduced functionality when errors occur
- **State Rollback**: Ability to revert to previous valid game state
- **User Notification**: Clear error messages with suggested actions
- **Automatic Retry**: For transient errors like resource calculations

## Testing Strategy

### Unit Testing

- **Component Isolation**: Each system component tested independently
- **Mock Dependencies**: Use mocks for external dependencies and other systems
- **Edge Cases**: Test boundary conditions and error scenarios
- **Performance**: Validate that systems meet performance requirements

### Integration Testing

- **System Interactions**: Test communication between different subsystems
- **Event Flow**: Verify event propagation and handling
- **Data Consistency**: Ensure data integrity across system boundaries
- **Resource Management**: Test resource allocation and distribution

### End-to-End Testing

- **User Workflows**: Test complete user scenarios from UI to data persistence
- **Simulation Accuracy**: Verify that simulation produces expected results
- **Performance Under Load**: Test with large cities and extended simulation time
- **Save/Load Functionality**: Ensure game state persistence works correctly

### Testing Tools and Frameworks

- **Unit Tests**: Jest for JavaScript/TypeScript testing
- **Integration Tests**: Custom test harness for system integration
- **Performance Tests**: Benchmark suite for performance regression testing
- **UI Tests**: Automated UI testing for user interaction validation

The testing strategy focuses on ensuring system reliability, performance, and user experience quality while maintaining code coverage above 80% for critical components.