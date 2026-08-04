import "./load-env";

import { Command } from "commander";
import { readCsvRows, passesQualityFilter, type RawCsvRow } from "./csv-source";
import { cleanHtmlBody, parseTags } from "./text-cleaner";
import { chunkText } from "./chunker";
import { embedBatch } from "./embedding";
import { insertBatch, pool, reindexEmbeddingIndex, type ChunkRecord } from "./db";

interface CliOptions {
  file: string;
  minScore?: number;
  quality: string;
  batchSize: number;
  chunkSize: number;
  chunkOverlap: number;
  limit?: number;
}

const program = new Command();

program
  .name("ingest")
  .description(
    "Lê um CSV de perguntas/respostas do Stack Overflow, filtra por qualidade, limpa, " +
      "faz chunking, gera embeddings (TensorFlow.js) e popula a tabela knowledge_chunks."
  )
  .requiredOption("--file <path>", "caminho do arquivo CSV de entrada")
  .option("--min-score <n>", "filtra por Score >= n (se a coluna Score existir no CSV)", Number)
  .option("--quality <label>", "filtra pela coluna Y (rótulo de qualidade)", "HQ")
  .option("--batch-size <n>", "quantos chunks são embedados/inseridos por lote", Number, 50)
  .option("--chunk-size <n>", "tamanho máximo de cada chunk, em caracteres", Number, 800)
  .option("--chunk-overlap <n>", "overlap entre chunks consecutivos, em caracteres", Number, 100)
  .option("--limit <n>", "processa no máximo N linhas do CSV (útil para testar rápido)", Number);

program.parse(process.argv);
const options = program.opts<CliOptions>();

/** Constrói a URL da pergunta original a partir do Id, quando presente no dataset. */
function buildSourceUrl(id: string | undefined): string | null {
  return id ? `https://stackoverflow.com/questions/${id}` : null;
}

/** Um chunk pronto para embedar: o texto ARMAZENADO (`content`) pode diferir do texto EMBEDADO (`embeddingText`). */
interface PendingChunk extends Omit<ChunkRecord, "embedding"> {
  embeddingText: string;
}

/**
 * Transforma uma linha crua do CSV, já filtrada, em um ou mais registros prontos
 * para embedar.
 *
 * `embeddingText` prefixa cada chunk com o título do post antes de gerar o
 * embedding — descoberta rodando este projeto contra o dataset real: muita
 * resposta do Stack Overflow é majoritariamente CÓDIGO (imports, declarações de
 * variável, JSX), e o Universal Sentence Encoder foi treinado em linguagem
 * natural — um chunk dominado por código embeda mal, quase sem sinal semântico
 * útil. O título, por outro lado, é short e denso ("Text Overlay Image with
 * Darkened Opacity React Native" diz muito mais sobre o problema do que o corpo
 * de código do post). Prefixar o título ancora o embedding no problema descrito,
 * mesmo quando o chunk em si é majoritariamente código.
 *
 * Importante: só o texto usado para GERAR o embedding leva o título; o `content`
 * armazenado (e exibido nos cards de fonte) continua sendo só o corpo limpo —
 * duplicar o título visualmente no snippet seria redundante, já que `source_title`
 * já é exibido separadamente.
 */
function rowToPendingChunks(row: RawCsvRow, chunkOptions: { maxChunkSize: number; overlap: number }): PendingChunk[] {
  const title = row.Title?.trim();
  if (!title || !row.Body) return [];

  const cleanedBody = cleanHtmlBody(row.Body);
  const chunks = chunkText(cleanedBody, chunkOptions);
  const tags = parseTags(row.Tags);
  const sourceUrl = buildSourceUrl(row.Id);
  const qualityScore = row.Score !== undefined ? Number(row.Score) : null;

  return chunks.map((content) => ({
    sourceTitle: title,
    content,
    embeddingText: `${title}. ${content}`,
    sourceUrl,
    tags,
    qualityScore: Number.isFinite(qualityScore) ? qualityScore : null,
  }));
}

async function main(): Promise<void> {
  const startedAt = Date.now();
  const chunkOptions = { maxChunkSize: options.chunkSize, overlap: options.chunkOverlap };

  let rowsRead = 0;
  let rowsAccepted = 0;
  let chunksInserted = 0;

  // Buffer de chunks pendentes (já limpos/chunked, ainda sem embedding) aguardando
  // atingir `batchSize` para serem embedados e inseridos juntos — ver db.ts para o
  // racional de por que agrupar em lotes.
  let pendingBatch: PendingChunk[] = [];

  async function flushBatch(): Promise<void> {
    if (pendingBatch.length === 0) return;

    const embeddings = await embedBatch(pendingBatch.map((c) => c.embeddingText));
    const records: ChunkRecord[] = pendingBatch.map(({ embeddingText: _embeddingText, ...chunk }, i) => ({
      ...chunk,
      embedding: embeddings[i] ?? [],
    }));

    await insertBatch(records);
    chunksInserted += records.length;
    pendingBatch = [];

    const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
    console.log(
      `[ingest] ${rowsRead} linhas lidas | ${rowsAccepted} aceitas | ${chunksInserted} chunks inseridos | ${elapsedSec}s decorridos`
    );
  }

  console.log(`[ingest] Iniciando leitura de ${options.file}`);
  console.log(
    `[ingest] Filtros: minScore=${options.minScore ?? "—"} quality=${options.quality} | ` +
      `chunkSize=${options.chunkSize} overlap=${options.chunkOverlap} batchSize=${options.batchSize}`
  );

  for await (const row of readCsvRows(options.file)) {
    rowsRead++;
    if (options.limit && rowsRead > options.limit) break;

    if (!passesQualityFilter(row, { minScore: options.minScore, qualityLabel: options.quality })) {
      continue;
    }
    rowsAccepted++;

    try {
      const pending = rowToPendingChunks(row, chunkOptions);
      pendingBatch.push(...pending);
    } catch (err) {
      // Uma linha malformada não deve abortar a ingestão inteira de milhares de
      // linhas — loga e segue para a próxima.
      console.warn(`[ingest] Falha ao processar linha ${rowsRead} (Id=${row.Id ?? "?"}): ${(err as Error).message}`);
      continue;
    }

    if (pendingBatch.length >= options.batchSize) {
      await flushBatch();
    }
  }

  await flushBatch(); // último lote parcial, menor que batchSize

  if (chunksInserted > 0) {
    // Reconstrói o índice ivfflat com os dados recém-inseridos — ver o
    // comentário em db.ts (reindexEmbeddingIndex) para o porquê disso ser
    // necessário e não apenas uma otimização opcional.
    console.log("[ingest] Reconstruindo índice ivfflat com os dados inseridos...");
    await reindexEmbeddingIndex();
  }

  console.log(
    `[ingest] Concluído: ${rowsRead} linhas lidas, ${rowsAccepted} aceitas pelo filtro de qualidade, ` +
      `${chunksInserted} chunks inseridos em ${((Date.now() - startedAt) / 1000).toFixed(1)}s`
  );

  await pool.end();
}

main().catch(async (err) => {
  console.error("[ingest] Falha fatal:", err);
  process.exitCode = 1;
  // Sem isso, conexões abertas do pool mantêm o processo vivo indefinidamente
  // mesmo após o erro já ter sido tratado.
  await pool.end().catch(() => undefined);
});
