export enum ErrorCategory {
  USER_INPUT = 'user_input',
  SYSTEM = 'system',
  DATA_INTEGRITY = 'data_integrity'
}

export enum MessageType {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  SUCCESS = 'success'
}

export class SimulationError extends Error {
  constructor(
    message: string,
    public category: ErrorCategory,
    public recoverable: boolean = true
  ) {
    super(message);
    this.name = 'SimulationError';
  }
}

export interface IErrorHandler {
  handleError(error: SimulationError): void;
  logError(error: Error): void;
  showUserMessage(message: string, type: MessageType): void;
}