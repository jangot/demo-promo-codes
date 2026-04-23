export type PromoCodeErrorCode =
  | 'PROMO_NOT_FOUND'
  | 'PROMO_CODE_ALREADY_EXISTS';

export class PromoCodeDomainError extends Error {
  constructor(
    public readonly code: PromoCodeErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'PromoCodeDomainError';
  }
}
