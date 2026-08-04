import type { NextFunction, Request, Response } from "express";
import type { ApiErrorDTO } from "@codehub/shared";
import { AppError } from "../utils/errors";
import { logger } from "../utils/logger";

/**
 * Middleware de erro central do Express (identificado pela assinatura de 4
 * argumentos — é assim que o Express o distingue de um middleware normal).
 *
 * Regra: erros conhecidos (`AppError`, produzidos deliberadamente pelo nosso
 * próprio código) retornam status e mensagem específicos, seguros de expor ao
 * cliente. Qualquer outro erro (bug, exceção não prevista) é logado com stack
 * trace completo, mas o cliente recebe só uma mensagem genérica — nunca
 * detalhes internos (stack, connection string, etc) que poderiam vazar
 * informação sensível.
 */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    logger.warn({ err, path: req.path }, "Requisição rejeitada com erro de domínio");
    const body: ApiErrorDTO = { error: err.code, message: err.message, details: err.details };
    res.status(err.statusCode).json(body);
    return;
  }

  logger.error({ err, path: req.path }, "Erro não tratado");
  const body: ApiErrorDTO = {
    error: "INTERNAL_SERVER_ERROR",
    message: "Algo deu errado ao processar sua requisição. Tente novamente em instantes.",
  };
  res.status(500).json(body);
}
