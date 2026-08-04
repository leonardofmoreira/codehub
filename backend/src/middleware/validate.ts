import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";
import { ValidationError } from "../utils/errors";

/**
 * Middleware genérico de validação de `req.body` contra um schema zod.
 *
 * Por que validar aqui e não dentro de cada controller: mantém os controllers
 * focados em orquestrar serviços, e garante que nenhum handler rode com um body
 * malformado — se a validação falhar, a requisição nem chega ao controller.
 * `parsed.data` sobrescreve `req.body` para já vir com os defaults do schema
 * aplicados (ex: `limit` ausente vira o default do schema).
 */
export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(new ValidationError("Corpo da requisição inválido", parsed.error.flatten()));
      return;
    }
    req.body = parsed.data;
    next();
  };
}
