import type { NextFunction, Request, Response } from "express";

type AsyncRouteHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

/**
 * Envolve um controller `async` para que rejeições de Promise cheguem ao
 * `error-handler` central em vez de virarem um "unhandled rejection" silencioso.
 *
 * Express 4 (a versão usada aqui) não faz `await` nos handlers de rota — se um
 * controller `async` lançar depois do primeiro `await`, o erro nunca chega ao
 * `next(err)` automaticamente. Esse wrapper fecha essa lacuna sem exigir
 * try/catch manual em cada controller.
 */
export function asyncHandler(handler: AsyncRouteHandler) {
  return (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res, next).catch(next);
  };
}
