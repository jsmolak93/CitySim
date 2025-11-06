export interface ITimeManager {
  getCurrentTime(): number;
  getDeltaTime(): number;
  setSpeed(multiplier: number): void;
  getSpeed(): number;
  reset(): void;
}

export class TimeManager implements ITimeManager {
  private currentTime: number = 0;
  private lastFrameTime: number = 0;
  private deltaTime: number = 0;
  private speedMultiplier: number = 1.0;
  private startTime: number = Date.now();

  getCurrentTime(): number {
    return this.currentTime;
  }

  getDeltaTime(): number {
    return this.deltaTime;
  }

  setSpeed(multiplier: number): void {
    if (multiplier < 0.1 || multiplier > 10) {
      throw new Error('Speed multiplier must be between 0.1 and 10');
    }
    this.speedMultiplier = multiplier;
  }

  getSpeed(): number {
    return this.speedMultiplier;
  }

  reset(): void {
    this.currentTime = 0;
    this.lastFrameTime = 0;
    this.deltaTime = 0;
    this.startTime = Date.now();
  }

  update(frameTime: number): void {
    if (this.lastFrameTime === 0) {
      this.lastFrameTime = frameTime;
      return;
    }

    // Calculate delta time in seconds
    this.deltaTime = (frameTime - this.lastFrameTime) / 1000;
    this.lastFrameTime = frameTime;
    
    // Apply speed multiplier and update current time
    this.currentTime += this.deltaTime * this.speedMultiplier;
  }

  getElapsedRealTime(): number {
    return (Date.now() - this.startTime) / 1000;
  }

  getSimulationTime(): number {
    return this.currentTime;
  }
}