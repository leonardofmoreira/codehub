import { Pool } from "pg";
import { env } from "../config/env";
import { logger } from "../utils/logger";

/**
 * Pool de conexões único e compartilhado por todo o processo.
 *
 * Por que um Pool e não uma conexão única: cada requisição HTTP concorrente
 * precisa de sua própria conexão com o Postgres enquanto a query está em voo
 * (você não pode reusar a mesma conexão para duas queries simultâneas). O `pg.Pool`
 * mantém um conjunto de conexões abertas e as empresta sob demanda via
 * `pool.query(...)`, o que é muito mais barato do que abrir/fechar uma conexão TCP
 * nova a cada requisição.
 */
export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  // Limite conservador: cada conexão do Postgres consome memória no servidor de
  // banco; 10 é suficiente para o volume de tráfego esperado de uma demo/estudo.
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on("error", (err) => {
  // Erros em conexões ociosas do pool (ex: banco derrubou a conexão) não têm um
  // `catch` natural — sem esse listener, eles derrubariam o processo Node inteiro.
  logger.error({ err }, "Erro inesperado em conexão ociosa do pool do Postgres");
});

/** Usado pelo healthcheck: confirma que o pool consegue de fato falar com o banco. */
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await pool.query("SELECT 1");
    return true;
  } catch (err) {
    logger.error({ err }, "Falha no healthcheck do banco de dados");
    return false;
  }
}
