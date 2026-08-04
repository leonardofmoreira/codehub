import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pool } from "./pool";
import { logger } from "../utils/logger";

/**
 * Aplica as migrations SQL em ordem. É idempotente (todos os DDLs usam
 * `IF NOT EXISTS`), então pode ser executado repetidamente com segurança —
 * tanto manualmente (`npm run migrate`) quanto como parte de um pipeline de deploy.
 *
 * Deliberadamente simples: para um projeto deste porte, uma tabela de "migrations
 * aplicadas" + runner de múltiplos arquivos seria over-engineering. Se o schema
 * crescer, esse é o primeiro lugar a evoluir para algo como node-pg-migrate.
 */
async function migrate(): Promise<void> {
  const sqlPath = join(__dirname, "migrations", "001_init.sql");
  const sql = readFileSync(sqlPath, "utf-8");

  logger.info({ sqlPath }, "Aplicando migration");
  await pool.query(sql);
  logger.info("Migration aplicada com sucesso");

  await pool.end();
}

migrate().catch((err) => {
  logger.error({ err }, "Falha ao aplicar migration");
  process.exit(1);
});
