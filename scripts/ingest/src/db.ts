import { Pool } from "pg";

export interface ChunkRecord {
  sourceTitle: string;
  content: string;
  sourceUrl: string | null;
  tags: string[];
  qualityScore: number | null;
  embedding: number[];
}

function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL não definida. Exporte a variável (ex: `export DATABASE_URL=postgresql://...`) " +
        "ou rode via `npm run ingest` na raiz do projeto com um `.env` carregado."
    );
  }
  return url;
}

export const pool = new Pool({ connectionString: requireDatabaseUrl(), max: 5 });

function toPgVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

/**
 * Insere um lote inteiro de chunks em uma única instrução `INSERT ... VALUES
 * (...), (...), (...)`.
 *
 * Por que multi-row insert e não um `INSERT` por linha dentro de um loop: cada
 * `INSERT` é um round-trip de rede com o Postgres. Para um dataset de dezenas de
 * milhares de chunks, um insert por linha significaria dezenas de milhares de
 * round-trips — o gargalo deixa de ser CPU/embedding e vira puramente latência de
 * rede. Agrupando em lotes (tamanho controlado por `--batch-size`), trocamos N
 * round-trips por N/batchSize, mantendo cada statement pequeno o suficiente para
 * não estourar limites de parâmetros do driver.
 */
export async function insertBatch(rows: ChunkRecord[]): Promise<void> {
  if (rows.length === 0) return;

  const columns = ["source_title", "content", "source_url", "tags", "quality_score", "embedding"];
  const values: unknown[] = [];
  const placeholders = rows.map((row, i) => {
    const base = i * columns.length;
    values.push(row.sourceTitle, row.content, row.sourceUrl, row.tags, row.qualityScore, toPgVectorLiteral(row.embedding));
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}::vector)`;
  });

  const query = `INSERT INTO knowledge_chunks (${columns.join(", ")}) VALUES ${placeholders.join(", ")}`;
  await pool.query(query, values);
}

/**
 * Reconstrói o índice `ivfflat` depois de uma carga em lote.
 *
 * Pegadinha real do pgvector (documentada, mas fácil de não notar): o índice
 * `ivfflat` usa k-means para agrupar os vetores em `lists` clusters NO MOMENTO em
 * que o índice é criado. Como a migration (`001_init.sql`) cria esse índice antes
 * de qualquer ingestão rodar, ele é construído sobre uma tabela vazia — o k-means
 * não tem vetores para agrupar, e os clusters ficam degenerados. Linhas inseridas
 * depois disso são atribuídas a esses clusters quebrados, e buscas por
 * similaridade passam a retornar resultados incompletos (menos vizinhos do que
 * deveriam) — silenciosamente, sem erro nenhum, porque do ponto de vista do SQL a
 * query é perfeitamente válida.
 *
 * `REINDEX` reconstrói o índice do zero usando os dados que já estão na tabela,
 * refazendo o k-means com vetores de verdade. Rodamos isso automaticamente ao
 * final de cada ingestão para que o índice nunca fique nesse estado degenerado.
 */
export async function reindexEmbeddingIndex(): Promise<void> {
  await pool.query("REINDEX INDEX knowledge_chunks_embedding_idx");
}
