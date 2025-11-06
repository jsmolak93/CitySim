import { BuildingType } from '../models/Building';
import { ZoneType } from '../models/Zone';

describe('Project Setup', () => {
  test('should import core types correctly', () => {
    expect(BuildingType.RESIDENTIAL).toBe('residential');
    expect(ZoneType.COMMERCIAL).toBe('commercial');
  });

  test('should have proper enum values', () => {
    expect(Object.values(BuildingType)).toContain('power_plant');
    expect(Object.values(ZoneType)).toContain('industrial');
  });
});