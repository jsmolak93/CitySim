import { Area } from '../models/Position';
import { ZoneType } from '../models/Zone';

export interface IZoningSystem {
  setZone(area: Area, zoneType: ZoneType): void;
  calculatePropertyValues(): void;
  updateZoneDevelopment(): void;
}