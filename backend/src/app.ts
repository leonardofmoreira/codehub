import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { router } from "./routes";
import { errorHandler } from "./middleware/error-handler";

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
    })
  );
  // Limite de payload propositalmente baixo: nenhuma requisição legítima desta API
  // (pergunta de chat, termo de busca) deveria se aproximar de 100kb. Isso corta
  // um vetor barato de abuso (bodies enormes consumindo memória/CPU de parsing).
  app.use(express.json({ limit: "100kb" }));

  // Log estruturado por requisição (método, path, status, latência) — não confundir
  // com os logs de aplicação (`logger` usado nos serviços); esse é o log de acesso HTTP.
  app.use(pinoHttp({ logger }));

  app.use("/api", router);

  app.use(errorHandler);

  return app;
}
