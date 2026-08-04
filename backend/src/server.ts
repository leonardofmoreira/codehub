import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { pool } from "./db/pool";
import { embeddingService } from "./services/embedding.service";

async function main(): Promise<void> {
  const app = createApp();

  // Carrega o modelo de embeddings ANTES de aceitar tráfego. Sem isso, a primeira
  // requisição de chat/busca pagaria o custo de load do modelo (1-3s) além da
  // latência normal — inaceitável para quem estiver testando a API pela primeira vez.
  await embeddingService.warmUp();

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "CodeHub backend no ar");
  });

  // Encerramento gracioso: para de aceitar novas conexões, deixa requisições em
  // andamento terminarem, e só então fecha o pool do Postgres. Sem isso, um
  // `docker stop` mataria conexões de banco no meio de uma query e um `SIGTERM`
  // em produção (ex: deploy, autoscaling down) derrubaria requisições em voo.
  const shutdown = (signal: string) => {
    logger.info({ signal }, "Encerrando servidor...");
    server.close(async () => {
      await pool.end();
      logger.info("Servidor encerrado com sucesso");
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  logger.error({ err }, "Falha ao iniciar o servidor");
  process.exit(1);
});
