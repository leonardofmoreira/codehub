/**
 * Hierarquia de erros de domínio.
 *
 * Por que classes de erro dedicadas em vez de `throw new Error("mensagem")` solto:
 * o middleware central de erros (`middleware/error-handler.ts`) precisa decidir o
 * status HTTP e a mensagem exposta ao cliente com base no *tipo* do erro, não em
 * parsing de string de mensagem. `instanceof AppError` também deixa claro, em
 * qualquer `catch`, se um erro já é "conhecido e seguro de expor" ou se é algo
 * inesperado que deve ser logado como bug e escondido do cliente.
 */
export abstract class AppError extends Error {
  abstract readonly statusCode: number;
  abstract readonly code: string;

  constructor(message: string, readonly details?: unknown) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  readonly statusCode = 400;
  readonly code = "VALIDATION_ERROR";
}

export class NotFoundError extends AppError {
  readonly statusCode = 404;
  readonly code = "NOT_FOUND";
}

/** Falha ao se comunicar com um serviço externo (Anthropic, ou o próprio Postgres). */
export class ExternalServiceError extends AppError {
  readonly statusCode = 502;
  readonly code = "EXTERNAL_SERVICE_ERROR";
}
