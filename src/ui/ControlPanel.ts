export interface IControlPanel {
  updateBudgetDisplay(budget: number): void;
  updatePopulationDisplay(population: number): void;
  updateResourceDisplay(power: number, water: number): void;
  updateSimulationControls(isPaused: boolean, speed: number): void;
  showBuildingMenu(): void;
  hideBuildingMenu(): void;
}