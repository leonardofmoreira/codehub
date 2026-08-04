import pino from "pino";
import { env } from "../config/env";

/**
 * Logger estruturado (JSON em produção, colorido/legível em dev via pino-pretty).
 *
 * Por que não `console.log`: logs em produção precisam ser parseáveis por uma
 * ferramenta de observabilidade (Datadog, CloudWatch, Loki...). `console.log("erro:",
 * err)` produz uma string solta sem nível, timestamp estruturado ou correlação — dá
 * pra "ver" no terminal, mas não dá pra filtrar por `level:error` num dashboard.
 * `pino` emite um objeto JSON por linha (`{"level":30,"msg":"...","time":...}`),
 * que é o formato que essas ferramentas esperam.
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  transport:
    env.NODE_ENV === "development"
      ? { target: "pino-pretty", options: { colorize: true, translateTime: "HH:MM:ss", ignore: "pid,hostname" } }
      : undefined,
});
