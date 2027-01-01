export type DomainErrorCode =
  | 'VALIDATION_ERROR'
  | 'SECURITY_ERROR'
  | 'STORAGE_ERROR'
  | 'NOT_FOUND'
  | 'AI_PROVIDER_ERROR';

export class DomainError extends Error {
  public readonly code: DomainErrorCode;
  public readonly details?: string;

  public constructor(code: DomainErrorCode, message: string, details?: string) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends DomainError {
  public constructor(message: string, details?: string) {
    super('VALIDATION_ERROR', message, details);
    this.name = 'ValidationError';
  }
}

export class SecurityError extends DomainError {
  public constructor(message: string, details?: string) {
    super('SECURITY_ERROR', message, details);
    this.name = 'SecurityError';
  }
}

export class StorageError extends DomainError {
  public constructor(message: string, details?: string) {
    super('STORAGE_ERROR', message, details);
    this.name = 'StorageError';
  }
}

export class AIProviderError extends DomainError {
  public constructor(message: string, details?: string) {
    super('AI_PROVIDER_ERROR', message, details);
    this.name = 'AI_PROVIDER_ERROR';
  }
}
