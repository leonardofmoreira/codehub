export interface ChunkOptions {
  /** Tamanho máximo de cada chunk, em caracteres. */
  maxChunkSize: number;
  /**
   * Quantos caracteres do final de um chunk são repetidos no início do próximo.
   * Ver explicação completa abaixo, na função `chunkText`.
   */
  overlap: number;
}

const MIN_CHUNK_LENGTH = 30; // descarta fragmentos residuais sem conteúdo semântico útil

/** Divide um texto em sentenças, usando pontuação final e quebras de parágrafo como fronteiras. */
function splitIntoSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Corte "duro" por caracteres, usado apenas quando uma única sentença já excede
 * `maxChunkSize` sozinha (ex: um bloco de código gigante sem pontuação) — nesse
 * caso não há fronteira semântica melhor para cortar.
 */
function hardSplit(text: string, { maxChunkSize, overlap }: ChunkOptions): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + maxChunkSize, text.length);
    chunks.push(text.slice(start, end));
    if (end === text.length) break;
    start = end - overlap;
  }
  return chunks;
}

/**
 * Divide um texto longo em chunks menores, respeitando fronteiras de sentença
 * sempre que possível.
 *
 * Por que chunking é necessário (duas razões independentes):
 *
 *   1. O Universal Sentence Encoder foi treinado e avaliado sobre frases e
 *      parágrafos curtos. Embedar uma resposta inteira de 5000 caracteres produz
 *      um único vetor que é uma "média" borrada de vários subtópicos — se a
 *      pergunta do usuário for sobre um desses subtópicos especificamente, a
 *      similaridade de cosseno com o vetor médio fica fraca mesmo que a resposta
 *      contenha a informação certa.
 *
 *   2. Granularidade de recuperação: no RAG, queremos trazer para o LLM o trecho
 *      mais relevante, não o post inteiro — isso mantém o prompt menor (custo/latência)
 *      e mais focado no que realmente responde à pergunta.
 *
 * Por que usar overlap entre chunks consecutivos: sem overlap, uma frase que
 * completa um raciocínio logo após um corte de chunk perde o contexto da frase
 * anterior (que ficou no chunk anterior). Repetir os últimos `overlap` caracteres
 * no início do chunk seguinte garante que nenhuma ideia fique "cortada ao meio"
 * do ponto de vista do que cada chunk individual consegue capturar.
 */
export function chunkText(text: string, options: ChunkOptions): string[] {
  const { maxChunkSize, overlap } = options;
  if (!text.trim()) return [];
  if (text.length <= maxChunkSize) return [text.trim()];

  const sentences = splitIntoSentences(text);
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    const candidate = current ? `${current} ${sentence}` : sentence;

    if (candidate.length > maxChunkSize && current) {
      chunks.push(current);
      // Começa o próximo chunk com a "cauda" do anterior, preservando contexto.
      const tail = current.slice(-overlap);
      current = `${tail} ${sentence}`.trim();
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);

  // Sentenças isoladas que já excedem maxChunkSize precisam de corte duro adicional.
  const finalChunks = chunks.flatMap((chunk) =>
    chunk.length > maxChunkSize ? hardSplit(chunk, options) : [chunk]
  );

  return finalChunks.map((c) => c.trim()).filter((c) => c.length >= MIN_CHUNK_LENGTH);
}
