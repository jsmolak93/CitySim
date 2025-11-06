import { GridCell } from '../models/Grid';
import { Position } from '../models/Position';
import { BuildingType } from '../models/Building';

export interface IMapRenderer {
  renderGrid(grid: GridCell[][]): void;
  renderBuildings(): void;
  renderOverlay(overlayType: OverlayType): void;
  highlightCell(position: Position): void;
  highlightCells(positions: Position[]): void;
  clearHighlights(): void;
  showAvailablePlacements(positions: Position[], buildingType: BuildingType): void;
  hideAvailablePlacements(): void;
  setGrid(grid: GridCell[][]): void;
  setSatisfactionData(satisfactionMap: Map<Position, number>): void;
  setPopulationDensity(densityMap: Map<Position, number>): void;
}

export enum OverlayType {
  NONE = 'none',
  CRIME = 'crime',
  TRAFFIC = 'traffic',
  RESOURCES = 'resources',
  ZONES = 'zones',
  PROPERTY_VALUES = 'property_values',
  AVAILABLE_PLACEMENTS = 'available_placements',
  CITIZEN_SATISFACTION = 'citizen_satisfaction',
  POPULATION_DENSITY = 'population_density'
}

export class MapRenderer implements IMapRenderer {
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private highlightedCells: Set<string> = new Set();
  private availablePlacements: Set<string> = new Set();
  private currentBuildingType?: BuildingType;
  private currentGrid: GridCell[][] = [];
  private currentOverlay: OverlayType = OverlayType.NONE;
  private satisfactionData: Map<Position, number> = new Map();
  private populationDensity: Map<Position, number> = new Map();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to get 2D rendering context');
    }
    this.context = context;
  }

  renderGrid(grid: GridCell[][]): void {
    this.currentGrid = grid;
    const cellSize = 20; // pixels per cell
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);

    for (let x = 0; x < grid.length; x++) {
      for (let y = 0; y < grid[x].length; y++) {
        const cell = grid[x][y];
        const pixelX = x * cellSize;
        const pixelY = y * cellSize;

        // Draw grid lines
        this.context.strokeStyle = '#ddd';
        this.context.lineWidth = 1;
        this.context.strokeRect(pixelX, pixelY, cellSize, cellSize);

        // Draw cell background based on state
        if (this.availablePlacements.has(`${x},${y}`)) {
          this.context.fillStyle = 'rgba(0, 255, 0, 0.3)'; // Green for available
          this.context.fillRect(pixelX, pixelY, cellSize, cellSize);
        } else if (this.highlightedCells.has(`${x},${y}`)) {
          this.context.fillStyle = 'rgba(255, 255, 0, 0.5)'; // Yellow for highlighted
          this.context.fillRect(pixelX, pixelY, cellSize, cellSize);
        }

        // Draw overlays based on current overlay type
        switch (this.currentOverlay) {
          case OverlayType.RESOURCES:
            this.drawResourceOverlay(cell, pixelX, pixelY, cellSize);
            break;
          case OverlayType.CITIZEN_SATISFACTION:
            this.drawSatisfactionOverlay(cell.position, pixelX, pixelY, cellSize);
            break;
          case OverlayType.POPULATION_DENSITY:
            this.drawPopulationDensityOverlay(cell.position, pixelX, pixelY, cellSize);
            break;
        }

        // Draw building if present
        if (cell.building) {
          this.context.fillStyle = this.getBuildingColor(cell.building.type);
          this.context.fillRect(pixelX + 2, pixelY + 2, cellSize - 4, cellSize - 4);
        }

        // Draw infrastructure
        if (cell.hasRoad) {
          this.context.fillStyle = '#666';
          this.context.fillRect(pixelX + 8, pixelY + 8, cellSize - 16, cellSize - 16);
        }

        if (cell.hasPowerLine) {
          this.context.strokeStyle = '#ff0';
          this.context.lineWidth = 2;
          this.context.beginPath();
          this.context.moveTo(pixelX, pixelY);
          this.context.lineTo(pixelX + cellSize, pixelY + cellSize);
          this.context.stroke();
        }
      }
    }
  }

  renderBuildings(): void {
    // Buildings are rendered as part of renderGrid
  }

  renderOverlay(overlayType: OverlayType): void {
    this.currentOverlay = overlayType;
    
    // Re-render grid with the new overlay
    if (this.currentGrid.length > 0) {
      this.renderGrid(this.currentGrid);
    }
  }

  highlightCell(position: Position): void {
    this.highlightedCells.add(`${position.x},${position.y}`);
  }

  highlightCells(positions: Position[]): void {
    for (const position of positions) {
      this.highlightCell(position);
    }
  }

  clearHighlights(): void {
    this.highlightedCells.clear();
  }

  showAvailablePlacements(positions: Position[], buildingType: BuildingType): void {
    this.availablePlacements.clear();
    this.currentBuildingType = buildingType;
    
    for (const position of positions) {
      this.availablePlacements.add(`${position.x},${position.y}`);
    }
  }

  hideAvailablePlacements(): void {
    this.availablePlacements.clear();
    this.currentBuildingType = undefined;
  }

  setGrid(grid: GridCell[][]): void {
    this.currentGrid = grid;
  }

  setSatisfactionData(satisfactionMap: Map<Position, number>): void {
    this.satisfactionData = new Map(satisfactionMap);
  }

  setPopulationDensity(densityMap: Map<Position, number>): void {
    this.populationDensity = new Map(densityMap);
  }

  private getBuildingColor(buildingType: BuildingType): string {
    switch (buildingType) {
      case BuildingType.RESIDENTIAL:
        return '#4CAF50'; // Green
      case BuildingType.COMMERCIAL:
        return '#2196F3'; // Blue
      case BuildingType.INDUSTRIAL:
        return '#FF9800'; // Orange
      case BuildingType.POWER_PLANT:
        return '#FFEB3B'; // Yellow
      case BuildingType.WATER_TREATMENT:
        return '#00BCD4'; // Cyan
      case BuildingType.POLICE_STATION:
        return '#9C27B0'; // Purple
      default:
        return '#757575'; // Gray
    }
  }

  private drawResourceOverlay(cell: GridCell, pixelX: number, pixelY: number, cellSize: number): void {
    // Only show overlay for cells with buildings that need resources
    if (!cell.building) {
      return;
    }

    const needsPower = cell.building.powerConsumption > 0;
    const needsWater = cell.building.waterConsumption > 0;
    
    // Draw power shortage indicator (red overlay)
    if (needsPower && !cell.resources.hasPower) {
      this.context.fillStyle = 'rgba(255, 0, 0, 0.4)'; // Red for power shortage
      this.context.fillRect(pixelX, pixelY, cellSize / 2, cellSize);
    }
    
    // Draw water shortage indicator (blue overlay)
    if (needsWater && !cell.resources.hasWater) {
      this.context.fillStyle = 'rgba(0, 0, 255, 0.4)'; // Blue for water shortage
      this.context.fillRect(pixelX + cellSize / 2, pixelY, cellSize / 2, cellSize);
    }

    // Draw efficiency indicator if building is operating at reduced efficiency
    if (cell.building.efficiency < 1.0) {
      this.context.strokeStyle = '#FF5722'; // Orange border for reduced efficiency
      this.context.lineWidth = 3;
      this.context.strokeRect(pixelX + 1, pixelY + 1, cellSize - 2, cellSize - 2);
      
      // Draw efficiency percentage
      this.context.fillStyle = '#000';
      this.context.font = '10px Arial';
      this.context.textAlign = 'center';
      const efficiencyText = `${Math.round(cell.building.efficiency * 100)}%`;
      this.context.fillText(efficiencyText, pixelX + cellSize / 2, pixelY + cellSize / 2 + 3);
    }
  }

  private drawSatisfactionOverlay(position: Position, pixelX: number, pixelY: number, cellSize: number): void {
    const satisfaction = this.getSatisfactionAtPosition(position);
    
    if (satisfaction === null) {
      return; // No citizens at this location
    }

    // Color gradient from red (0) to yellow (0.5) to green (1)
    let color: string;
    if (satisfaction < 0.5) {
      // Red to yellow
      const ratio = satisfaction * 2;
      const red = 255;
      const green = Math.round(255 * ratio);
      color = `rgba(${red}, ${green}, 0, 0.6)`;
    } else {
      // Yellow to green
      const ratio = (satisfaction - 0.5) * 2;
      const red = Math.round(255 * (1 - ratio));
      const green = 255;
      color = `rgba(${red}, ${green}, 0, 0.6)`;
    }

    this.context.fillStyle = color;
    this.context.fillRect(pixelX, pixelY, cellSize, cellSize);

    // Draw satisfaction percentage
    this.context.fillStyle = '#000';
    this.context.font = '10px Arial';
    this.context.textAlign = 'center';
    const satisfactionText = `${Math.round(satisfaction * 100)}%`;
    this.context.fillText(satisfactionText, pixelX + cellSize / 2, pixelY + cellSize / 2 + 3);
  }

  private drawPopulationDensityOverlay(position: Position, pixelX: number, pixelY: number, cellSize: number): void {
    const density = this.getPopulationDensityAtPosition(position);
    
    if (density === 0) {
      return; // No citizens at this location
    }

    // Color intensity based on population density
    const maxDensity = 10; // Assume max 10 citizens per cell for color scaling
    const intensity = Math.min(1, density / maxDensity);
    const alpha = 0.3 + (intensity * 0.5); // Alpha from 0.3 to 0.8

    this.context.fillStyle = `rgba(0, 100, 200, ${alpha})`;
    this.context.fillRect(pixelX, pixelY, cellSize, cellSize);

    // Draw population count
    this.context.fillStyle = '#fff';
    this.context.font = '10px Arial';
    this.context.textAlign = 'center';
    this.context.fillText(density.toString(), pixelX + cellSize / 2, pixelY + cellSize / 2 + 3);
  }

  private getSatisfactionAtPosition(position: Position): number | null {
    for (const [pos, satisfaction] of this.satisfactionData) {
      if (pos.x === position.x && pos.y === position.y) {
        return satisfaction;
      }
    }
    return null;
  }

  private getPopulationDensityAtPosition(position: Position): number {
    for (const [pos, density] of this.populationDensity) {
      if (pos.x === position.x && pos.y === position.y) {
        return density;
      }
    }
    return 0;
  }
}