import type { ChatMessageDTO, ChatResponseDTO, SourceDTO } from "@codehub/shared";
import { env } from "../config/env";
import { embeddingService } from "./embedding.service";
import { createLLMProvider } from "./llm/llm-provider.factory";
import { knowledgeChunkRepository, toSnippet } from "../repositories/knowledge-chunk.repository";

const llmProvider = createLLMProvider();

function distanceToSimilarity(distance: number): number {
  return Math.max(0, Math.min(1, 1 - distance));
}

/**
 * Orquestra o fluxo completo de RAG (Retrieval-Augmented Generation) para o chat:
 *
 *   1. RETRIEVE — embeda a pergunta do usuário e busca os `SEMANTIC_SEARCH_TOP_K`
 *      chunks mais similares no Postgres (via pgvector).
 *   2. AUGMENT  — passa esses chunks como contexto para o LLM (ver
 *      `buildSystemPrompt` em anthropic-llm.provider.ts).
 *   3. GENERATE — o LLM produz a resposta final em linguagem natural, embasada
 *      nesse contexto.
 *
 * As mesmas fontes usadas para embasar a resposta são devolvidas ao cliente em
 * `sources`, para transparência/citação — o usuário consegue conferir de onde veio
 * cada afirmação, em vez de confiar cegamente no texto gerado.
 */
export const chatService = {
  async answer(message: string, history: ChatMessageDTO[] = []): Promise<ChatResponseDTO> {
    const embedding = await embeddingService.embed(message);
    const rows = await knowledgeChunkRepository.findSimilar(embedding, env.SEMANTIC_SEARCH_TOP_K);

    const sources: SourceDTO[] = rows.map((row) => ({
      id: row.id,
      title: row.source_title,
      snippet: toSnippet(row.content),
      url: row.source_url,
      tags: row.tags,
      similarity: distanceToSimilarity(row.distance),
    }));

    const answer = await llmProvider.generateAnswer({
      question: message,
      history: history.map((turn) => ({ role: turn.role, content: turn.content })),
      context: rows.map((row) => ({ title: row.source_title, content: row.content, url: row.source_url })),
    });

    return { answer, sources };
  },
};
