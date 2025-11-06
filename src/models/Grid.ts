import { Position } from './Position';
import { Building } from './Building';
import { ZoneType } from './Zone';
import { ResourceStatus } from './Resource';

export interface GridCell {
  position: Position;
  building?: Building;
  zone?: ZoneType;
  hasRoad: boolean;
  hasPowerLine: boolean;
  resources: ResourceStatus;
}