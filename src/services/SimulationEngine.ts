import { ITimeManager } from '../core/TimeManager';
import { IEventSystem, GameEvent } from '../core/EventSystem';

export interface ISimulationEngine {
  start(): void;
  pause(): void;
  resume(): void;
  setSpeed(multiplier: number): void;
  update(deltaTime: number): void;
  isRunning(): boolean;
  isPaused(): boolean;
}

export class SimulationEngine implements ISimulationEngine {
  private running: boolean = false;
  private paused: boolean = false;
  private speed: number = 1.0;
  private lastUpdateTime: number = 0;
  private animationFrameId?: number;

  constructor(
    private timeManager: ITimeManager,
    private eventSystem: IEventSystem
  ) {}

  start(): void {
    if (this.running) return;
    
    this.running = true;
    this.paused = false;
    this.lastUpdateTime = performance.now();
    
    this.eventSystem.emit({
      type: 'simulation.started',
      data: { speed: this.speed },
      timestamp: Date.now()
    });
    
    this.gameLoop();
  }

  pause(): void {
    if (!this.running || this.paused) return;
    
    this.paused = true;
    
    this.eventSystem.emit({
      type: 'simulation.paused',
      data: {},
      timestamp: Date.now()
    });
  }

  resume(): void {
    if (!this.running || !this.paused) return;
    
    this.paused = false;
    this.lastUpdateTime = performance.now();
    
    this.eventSystem.emit({
      type: 'simulation.resumed',
      data: { speed: this.speed },
      timestamp: Date.now()
    });
    
    this.gameLoop();
  }

  setSpeed(multiplier: number): void {
    if (multiplier < 0.1 || multiplier > 10) {
      throw new Error('Speed multiplier must be between 0.1 and 10');
    }
    
    this.speed = multiplier;
    this.timeManager.setSpeed(multiplier);
    
    this.eventSystem.emit({
      type: 'simulation.speedChanged',
      data: { speed: multiplier },
      timestamp: Date.now()
    });
  }

  update(deltaTime: number): void {
    if (!this.running || this.paused) return;
    
    // Apply speed multiplier to delta time
    const adjustedDeltaTime = deltaTime * this.speed;
    
    // Emit update event for all systems to process
    this.eventSystem.emit({
      type: 'simulation.update',
      data: { deltaTime: adjustedDeltaTime },
      timestamp: Date.now()
    });
  }

  isRunning(): boolean {
    return this.running;
  }

  isPaused(): boolean {
    return this.paused;
  }

  stop(): void {
    this.running = false;
    this.paused = false;
    
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = undefined;
    }
    
    this.eventSystem.emit({
      type: 'simulation.stopped',
      data: {},
      timestamp: Date.now()
    });
  }

  private gameLoop(): void {
    if (!this.running || this.paused) return;
    
    const currentTime = performance.now();
    const deltaTime = (currentTime - this.lastUpdateTime) / 1000; // Convert to seconds
    this.lastUpdateTime = currentTime;
    
    this.update(deltaTime);
    
    this.animationFrameId = requestAnimationFrame(() => this.gameLoop());
  }
}