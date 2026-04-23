export type ActivationErrorCode =
  | 'PROMO_NOT_FOUND'
  | 'PROMO_EXPIRED'
  | 'PROMO_LIMIT_EXCEEDED'
  | 'PROMO_ALREADY_ACTIVATED';

export class ActivationDomainError extends Error {
  constructor(
    public readonly code: ActivationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ActivationDomainError';
  }
}
