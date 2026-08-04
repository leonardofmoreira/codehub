import type { SearchResultDTO } from "@codehub/shared";
import { embeddingService } from "./embedding.service";
import {
  knowledgeChunkRepository,
  toSnippet,
  type KnowledgeChunkRow,
  type KnowledgeChunkWithDistance,
} from "../repositories/knowledge-chunk.repository";

function toSearchResult(row: KnowledgeChunkRow, similarity: number | null): SearchResultDTO {
  return {
    id: row.id,
    title: row.source_title,
    snippet: toSnippet(row.content),
    url: row.source_url,
    tags: row.tags,
    similarity,
  };
}

/**
 * pgvector's `<=>` computa distância de cosseno, definida como `1 - similaridade_de_cosseno`
 * para vetores já normalizados (o USE normaliza sua saída para norma 1, então essa
 * relação vale exatamente aqui). Convertendo de volta para similaridade, obtemos um
 * score em [0, 1] onde 1 = idêntico — mais intuitivo para exibir como "92% relevante"
 * do que uma distância crua, onde menor é melhor (contraintuitivo numa UI).
 */
function distanceToSimilarity(distance: number): number {
  const similarity = 1 - distance;
  return Math.max(0, Math.min(1, similarity));
}

export const searchService = {
  /** Busca vetorial pura: embeda a query e retorna os chunks mais próximos por cosseno. */
  async semanticSearch(query: string, limit: number): Promise<SearchResultDTO[]> {
    const embedding = await embeddingService.embed(query);
    const rows = await knowledgeChunkRepository.findSimilar(embedding, limit);
    return rows.map((row: KnowledgeChunkWithDistance) => toSearchResult(row, distanceToSimilarity(row.distance)));
  },

  /** Busca tradicional por palavra-chave (ILIKE) — sem noção de similaridade, por isso `null`. */
  async keywordSearch(query: string, limit: number): Promise<SearchResultDTO[]> {
    const rows = await knowledgeChunkRepository.findByKeyword(query, limit);
    return rows.map((row) => toSearchResult(row, null));
  },

  /** Roda as duas buscas em paralelo, para o endpoint de comparação lado a lado. */
  async compare(query: string, limit: number): Promise<{ keyword: SearchResultDTO[]; semantic: SearchResultDTO[] }> {
    const [keyword, semantic] = await Promise.all([
      searchService.keywordSearch(query, limit),
      searchService.semanticSearch(query, limit),
    ]);
    return { keyword, semantic };
  },
};
