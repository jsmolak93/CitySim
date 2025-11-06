import { BuildingService } from '../services/BuildingService';
import { CityGrid } from '../core/CityGrid';
import { EventSystem } from '../core/EventSystem';
import { BuildingType } from '../models/Building';
import { Position } from '../models/Position';
import { MoneyService } from '../services/MoneyService';

describe('Building Placement and Validation - Task 3.2', () => {
    let buildingService: BuildingService;
    let cityGrid: CityGrid;
    let eventSystem: EventSystem;
    let moneyService: MoneyService;

    beforeEach(() => {
        // Initialize core systems
        cityGrid = new CityGrid(10, 10);
        eventSystem = new EventSystem();
        moneyService = new MoneyService(eventSystem, 50000);
        buildingService = new BuildingService(cityGrid, eventSystem, moneyService);
    });

    describe('Grid Validation (Requirement 1.1, 1.2)', () => {
        test('should validate placement on valid grid locations', () => {
            const validPositions: Position[] = [
                { x: 0, y: 0 },
                { x: 5, y: 5 },
                { x: 9, y: 9 }
            ];

            validPositions.forEach(position => {
                const validation = buildingService.canPlaceBuilding(BuildingType.RESIDENTIAL, position);
                expect(validation.valid).toBe(true);
                expect(validation.error).toBeUndefined();
            });
        });

        test('should reject placement outside grid bounds', () => {
            const invalidPositions: Position[] = [
                { x: -1, y: 0 },
                { x: 0, y: -1 },
                { x: 10, y: 5 },
                { x: 5, y: 10 },
                { x: 15, y: 15 }
            ];

            invalidPositions.forEach(position => {
                const validation = buildingService.canPlaceBuilding(BuildingType.RESIDENTIAL, position);
                expect(validation.valid).toBe(false);
                expect(validation.error).toContain('outside grid bounds');
            });
        });
    });

    describe('Occupied Location Validation (Requirement 1.3)', () => {
        test('should prevent placement on occupied locations with error message', () => {
            const position: Position = { x: 3, y: 3 };

            // Place first building
            const firstResult = buildingService.placeBuilding(BuildingType.RESIDENTIAL, position);
            expect(firstResult.success).toBe(true);

            // Try to place second building at same location
            const secondResult = buildingService.placeBuilding(BuildingType.COMMERCIAL, position);
            expect(secondResult.success).toBe(false);
            expect(secondResult.error).toContain('occupied');
        });

        test('should allow placement on adjacent empty cells', () => {
            const occupiedPosition: Position = { x: 5, y: 5 };
            const adjacentPositions: Position[] = [
                { x: 4, y: 5 },
                { x: 6, y: 5 },
                { x: 5, y: 4 },
                { x: 5, y: 6 }
            ];

            // Place building at center
            buildingService.placeBuilding(BuildingType.RESIDENTIAL, occupiedPosition);

            // Test adjacent positions are still available
            adjacentPositions.forEach(position => {
                const validation = buildingService.canPlaceBuilding(BuildingType.COMMERCIAL, position);
                expect(validation.valid).toBe(true);
            });
        });
    });

    describe('Cost Deduction and Budget Validation (Requirement 1.5)', () => {
        test('should deduct correct cost when building is placed', () => {
            const position: Position = { x: 2, y: 2 };
            const initialBudget = buildingService.getCurrentBudget();
            const expectedCost = 2500; // Commercial building cost

            const result = buildingService.placeBuilding(BuildingType.COMMERCIAL, position);

            expect(result.success).toBe(true);
            expect(result.costDeducted).toBe(expectedCost);
            expect(buildingService.getCurrentBudget()).toBe(initialBudget - expectedCost);
        });

        test('should prevent placement when insufficient funds', () => {
            // Set budget lower than building cost
            buildingService.setBudget(500);
            const position: Position = { x: 1, y: 1 };

            const result = buildingService.placeBuilding(BuildingType.RESIDENTIAL, position);

            expect(result.success).toBe(false);
            expect(result.error).toContain('Insufficient funds');
        });

        test('should not deduct cost on failed placement', () => {
            const initialBudget = buildingService.getCurrentBudget();
            const invalidPosition: Position = { x: 15, y: 15 }; // Outside grid

            const result = buildingService.placeBuilding(BuildingType.RESIDENTIAL, invalidPosition);

            expect(result.success).toBe(false);
            expect(buildingService.getCurrentBudget()).toBe(initialBudget); // Budget unchanged
        });
    });

    describe('Visual Feedback for Available Placements', () => {
        test('should provide available placement locations when building type selected', () => {
            const availableLocations = buildingService.getAvailablePlacementLocations(BuildingType.RESIDENTIAL);

            // Should return all empty cells (10x10 = 100 cells)
            expect(availableLocations.length).toBe(100);

            // Verify all returned positions are valid
            availableLocations.forEach(position => {
                expect(position.x).toBeGreaterThanOrEqual(0);
                expect(position.x).toBeLessThan(10);
                expect(position.y).toBeGreaterThanOrEqual(0);
                expect(position.y).toBeLessThan(10);
            });
        });

        test('should update available locations after building placement', () => {
            const initialLocations = buildingService.getAvailablePlacementLocations(BuildingType.RESIDENTIAL);

            // Place a building
            const position: Position = { x: 0, y: 0 };
            buildingService.placeBuilding(BuildingType.RESIDENTIAL, position);

            const updatedLocations = buildingService.getAvailablePlacementLocations(BuildingType.RESIDENTIAL);

            // Should have one less available location
            expect(updatedLocations.length).toBe(initialLocations.length - 1);

            // The occupied position should not be in available locations
            const occupiedLocationExists = updatedLocations.some(
                loc => loc.x === position.x && loc.y === position.y
            );
            expect(occupiedLocationExists).toBe(false);
        });

        test('should return empty array when no affordable locations available', () => {
            // Set budget to 0
            buildingService.setBudget(0);

            const availableLocations = buildingService.getAvailablePlacementLocations(BuildingType.RESIDENTIAL);

            expect(availableLocations.length).toBe(0);
        });
    });

    describe('Error Handling', () => {
        test('should handle invalid building types gracefully', () => {
            const position: Position = { x: 1, y: 1 };
            const result = buildingService.placeBuilding('invalid_type' as BuildingType, position);

            expect(result.success).toBe(false);
            expect(result.error).toContain('Unknown building type');
        });

        test('should provide clear error messages for different failure scenarios', () => {
            const testCases = [
                {
                    scenario: 'Outside grid bounds',
                    position: { x: 15, y: 15 },
                    expectedError: 'outside grid bounds'
                },
                {
                    scenario: 'Insufficient funds',
                    position: { x: 1, y: 1 },
                    setup: () => buildingService.setBudget(100),
                    expectedError: 'Insufficient funds'
                }
            ];

            testCases.forEach(testCase => {
                if (testCase.setup) {
                    testCase.setup();
                }

                const result = buildingService.placeBuilding(BuildingType.RESIDENTIAL, testCase.position);

                expect(result.success).toBe(false);
                expect(result.error).toContain(testCase.expectedError);
            });
        });
    });

    describe('Multiple Building Types Support', () => {
        test('should support placement of all required building types', () => {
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