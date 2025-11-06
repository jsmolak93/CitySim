import { Position } from '../models/Position';

export interface ICrimeSystem {
  calculateCrimeScore(position: Position): number;
  updateCrimeMap(): void;
  getPoliceInfluence(position: Position): number;
}