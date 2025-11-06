# City Simulation System

A comprehensive urban management and growth simulation built with TypeScript.

## Project Structure

```
src/
├── core/           # Core system components
│   ├── EventSystem.ts
│   ├── CityGrid.ts
│   └── TimeManager.ts
├── models/         # Data models and types
│   ├── Building.ts
│   ├── Citizen.ts
│   ├── GameState.ts
│   ├── Grid.ts
│   ├── Position.ts
│   ├── Resource.ts
│   └── Zone.ts
├── services/       # Business logic services
│   ├── BuildingService.ts
│   ├── CitizenService.ts
│   ├── CrimeService.ts
│   ├── MoneyService.ts
│   ├── ResourceService.ts
│   ├── ShippingService.ts
│   ├── SimulationEngine.ts
│   ├── TransportationService.ts
│   └── ZoningService.ts
├── ui/             # User interface components
│   ├── GameInterface.ts
│   ├── MapRenderer.ts
│   ├── ControlPanel.ts
│   └── InfoOverlay.ts
└── utils/          # Utility functions
    └── ErrorHandler.ts
```

## Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Build the project:
   ```bash
   npm run build
   ```

3. Run in development mode:
   ```bash
   npm run dev
   ```

4. Run tests:
   ```bash
   npm test
   ```

## Architecture

The system follows a modular, event-driven architecture with clear separation of concerns:

- **Core**: Fundamental system components (grid, events, time)
- **Models**: Data structures and type definitions
- **Services**: Business logic and system management
- **UI**: User interface and interaction handling
- **Utils**: Shared utilities and error handling

All components communicate through well-defined interfaces to ensure maintainability and testability.