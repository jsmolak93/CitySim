import { Position, Area } from './Position';

export enum ZoneType {
  RESIDENTIAL = 'residential',
  COMMERCIAL = 'commercial',
  INDUSTRIAL = 'industrial',
  UNZONED = 'unzoned'
}

export interface Zone {
  area: Area;
  type: ZoneType;
  propertyValue: number;
  developmentLevel: number;
}