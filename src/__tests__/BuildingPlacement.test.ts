import { BuildingService } from '../services/BuildingService';
import { CityGrid } from '../core/CityGrid';
import { EventSystem } from '../core/EventSystem';
import { BuildingType } from '../models/Building';
import { Position } from '../models/Position';
import { MoneyService } from '../services/MoneyService';

describe('Building Placement System', () => {
  let buildingService: BuildingService;
  let cityGrid: CityGrid;
  let eventSystem: EventSystem;
  let moneyService: MoneyService;

  beforeEach(() => {
    cityGrid = new CityGrid(10, 10);
    eventSystem = new EventSystem();
    moneyService = new MoneyService(eventSystem, 100000);
    buildingService = new BuildingService(cityGrid, eventSystem, moneyService);
  });

  describe('Building Placement Validation', () => {
    test('should validate valid placement location', () => {
      const position: Position = { x: 5, y: 5 };
      const validation = buildingService.canPlaceBuilding(BuildingType.RESIDENTIAL, position);
      
      expect(validation.valid).toBe(true);
      expect(validation.error).toBeUndefined();
    });

    test('should reject placement on occupied location', () => {
      const position: Position = { x: 3, y: 3 };
      
      // Place first building
      const firstResult = buildingService.placeBuilding(BuildingType.RESIDENTIAL, position);
      expect(firstResult.success).toBe(true);
      
      // Try to place second building at same location
      const validation = buildingService.canPlaceBuilding(BuildingType.COMMERCIAL, position);
      expect(validation.valid).toBe(false);
      expect(validation.error).toContain('already occupied');
    });

    test('should reject placement outside grid bounds', () => {
      const position: Position = { x: 15, y: 15 };
      const validation = buildingService.canPlaceBuilding(BuildingType.RESIDENTIAL, position);
      
      expect(validation.valid).toBe(false);
      expect(validation.error).toContain('outside grid bounds');
    });
  });

  describe('Building Placement Logic', () => {
    test('should successfully place building with valid parameters', () => {
      const position: Position = { x: 2, y: 2 };
      const result = buildingService.placeBuilding(BuildingType.RESIDENTIAL, position);
      
      expect(result.success).toBe(true);
      expect(result.building).toBeDefined();
      expect(result.building?.type).toBe(BuildingType.RESIDENTIAL);
      expect(result.building?.position).toEqual(position);
      expect(result.costDeducted).toBe(1000); // Residential cost
    });

    test('should deduct correct cost from budget', () => {
      const initialBudget = buildingService.getCurrentBudget();
      const position: Position = { x: 1, y: 1 };
      
      const result = buildingService.placeBuilding(BuildingType.COMMERCIAL, position);
      
      expect(result.success).toBe(true);
      expect(buildingService.getCurrentBudget()).toBe(initialBudget - 2500); // Commercial cost
    });

    test('should reject placement when insufficient funds', () => {
      // Set low budget
      buildingService.setBudget(500);
      
      const position: Position = { x: 4, y: 4 };
      const result = buildingService.placeBuilding(BuildingType.RESIDENTIAL, position);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Insufficient funds');
    });
  });

  describe('Available Placement Locations', () => {
    test('should return all empty cells when budget allows', () => {
      const availableLocations = buildingService.getAvailablePlacementLocations(BuildingType.RESIDENTIAL);
      
      // Should return all 100 cells (10x10 grid)
      expect(availableLocations.length).toBe(100);
    });

    test('should return empty array when insufficient budget', () => {
      buildingService.setBudget(100); // Less than any building cost
      
      const availableLocations = buildingService.getAvailablePlacementLocations(BuildingType.RESIDENTIAL);
      
      expect(availableLocations.length).toBe(0);
    });

    test('should exclude occupied locations', () => {
      // Place a building
      buildingService.placeBuilding(BuildingType.RESIDENTIAL, { x: 0, y: 0 });
      
      const availableLocations = buildingService.getAvailablePlacementLocations(BuildingType.COMMERCIAL);
      
      // Should return 99 cells (100 - 1 occupied)
      expect(availableLocations.length).toBe(99);
      expect(availableLocations.find(pos => pos.x === 0 && pos.y === 0)).toBeUndefined();
    });
  });

  describe('Error Handling', () => {
    test('should handle invalid building type gracefully', () => {
      const position: Position = { x: 1, y: 1 };
      const result = buildingService.placeBuilding('invalid_type' as BuildingType, position);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Unknown building type');
    });

    test('should emit placement events on success', () => {
      const eventSpy = jest.fn();
      eventSystem.subscribe('building_placed', eventSpy);
      
      const position: Position = { x: 7, y: 7 };
      buildingService.placeBuilding(BuildingType.INDUSTRIAL, position);
      
      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'building_placed',
          data: expect.objectContaining({
            position,
            costDeducted: 5000
          })
        })
      );
    });
  });

  describe('Building Support Requirements', () => {
    test('should support all required building types', () => {
      const requiredTypes = [
        BuildingType.RESIDENTIAL,
        BuildingType.COMMERCIAL,
        BuildingType.INDUSTRIAL
      ];
      
      requiredTypes.forEach((type, index) => {
        const position: Position = { x: index, y: 0 };
        const result = buildingService.placeBuilding(type, position);
        
        expect(result.success).toBe(true);
        expect(result.building?.type).toBe(type);
      });
    });
  });
});