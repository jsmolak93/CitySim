import { Position } from '../models/Position';
import { Building } from '../models/Building';

export interface IInfoOverlay {
  showBuildingInfo(building: Building): void;
  showCellInfo(position: Position): void;
  showFinancialReport(): void;
  showCityStatistics(): void;
  hide(): void;
}