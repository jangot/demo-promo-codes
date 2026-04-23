export type ApiValidationItem = {
  field: string;
  errors: string[];
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    validationItems?: ApiValidationItem[];
  };
};

export abstract class BaseApiExceptionFilter {
  protected buildErrorBody(params: {
    code: string;
    message: string;
    validationItems?: ApiValidationItem[];
  }): ApiErrorBody {
    return {
      error: {
        code: params.code,
        message: params.message,
        ...(params.validationItems
          ? { validationItems: params.validationItems }
          : {}),
      },
    };
  }
}
