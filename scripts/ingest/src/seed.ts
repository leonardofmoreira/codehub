import "./load-env";

import { chunkText } from "./chunker";
import { embedBatch } from "./embedding";
import { insertBatch, pool, reindexEmbeddingIndex, type ChunkRecord } from "./db";
import { seedEntries } from "./seed-data";

/**
 * Popula a base com um punhado de boas práticas escritas à mão, reaproveitando
 * exatamente o mesmo pipeline de `ingest.ts` (chunking → embeddings → insert em
 * lote → reindex) — só troca a fonte dos dados (array em memória em vez de CSV).
 * Existe para dar algo pra testar chat/busca em segundos, sem precisar baixar o
 * dataset do Kaggle primeiro. Não roda sozinho em lugar nenhum: `npm run seed`.
 */
async function main(): Promise<void> {
  const chunkOptions = { maxChunkSize: 800, overlap: 100 };

  // Prefixa o título ao texto usado para embedar (não ao `content` armazenado) —
  // mesmo racional de `ingest.ts` (ver o comentário de `rowToPendingChunks` lá):
  // ancora o embedding no problema descrito pelo título, mesmo que menos crítico
  // aqui já que o conteúdo do seed é prosa limpa, não código.
  const pending = seedEntries.flatMap((entry) =>
    chunkText(entry.content, chunkOptions).map((content) => ({
      sourceTitle: entry.title,
      content,
      embeddingText: `${entry.title}. ${content}`,
      // Sem URL: estas não são fontes reais do Stack Overflow (ver seed-data.ts),
      // então não fabricamos um link como se fosse uma citação legítima.
      sourceUrl: null,
      tags: entry.tags,
      qualityScore: null,
    }))
  );

  console.log(`[seed] Gerando embeddings para ${pending.length} chunks de exemplo...`);
  const embeddings = await embedBatch(pending.map((c) => c.embeddingText));
  const records: ChunkRecord[] = pending.map(({ embeddingText: _embeddingText, ...chunk }, i) => ({
    ...chunk,
    embedding: embeddings[i] ?? [],
  }));

  await insertBatch(records);
  console.log(`[seed] ${records.length} chunks inseridos. Reconstruindo índice ivfflat...`);
  await reindexEmbeddingIndex();

  console.log("[seed] Concluído — a base já tem dados suficientes para testar /api/search, /api/search/compare e /api/chat.");
  await pool.end();
}

main().catch(async (err) => {
  console.error("[seed] Falha fatal:", err);
  process.exitCode = 1;
  await pool.end().catch(() => undefined);
});
