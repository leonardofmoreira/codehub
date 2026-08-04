/**
 * Contratos de API compartilhados entre backend e frontend.
 *
 * Por que isso existe: sem esse pacote, request/response de cada endpoint seriam
 * tipados duas vezes (uma no Express, outra no React) e divergiriam silenciosamente
 * assim que alguém mudasse um campo de um lado só. Publicando um pacote de workspace
 * (`@codehub/shared`) e importando os mesmos tipos dos dois lados, uma mudança de
 * contrato quebra o build imediatamente em quem ainda não foi atualizado.
 */

/** Papel de uma mensagem dentro do histórico de conversa. */
export type ChatRole = "user" | "assistant";

/** Uma mensagem trocada no chat, usada tanto no histórico enviado quanto na resposta. */
export interface ChatMessageDTO {
  role: ChatRole;
  content: string;
}

/**
 * Uma fonte (chunk do knowledge_chunks) usada para embasar uma resposta ou retornada
 * por uma busca. `similarity` é sempre normalizado para o intervalo [0, 1], onde 1
 * significa "idêntico" — é o que o frontend converte para o badge "92% relevante".
 * Em resultados de busca por palavra-chave (ILIKE), não existe uma noção de distância
 * vetorial, então `similarity` fica `null` nesses casos.
 */
export interface SourceDTO {
  id: number;
  title: string;
  /** Trecho do conteúdo original, já truncado para exibição em card. */
  snippet: string;
  url: string | null;
  tags: string[];
  similarity: number | null;
}

// ---------------------------------------------------------------------------
// POST /api/chat
// ---------------------------------------------------------------------------

export interface ChatRequestDTO {
  message: string;
  /** Histórico da conversa (sem a mensagem atual), usado como contexto para o LLM. */
  history?: ChatMessageDTO[];
}

export interface ChatResponseDTO {
  answer: string;
  sources: SourceDTO[];
}

// ---------------------------------------------------------------------------
// POST /api/search
// ---------------------------------------------------------------------------

export interface SearchRequestDTO {
  query: string;
  /** Quantidade máxima de resultados. Default aplicado no backend se omitido. */
  limit?: number;
}

export interface SearchResultDTO extends SourceDTO {}

export interface SearchResponseDTO {
  query: string;
  results: SearchResultDTO[];
}

// ---------------------------------------------------------------------------
// POST /api/search/compare
// ---------------------------------------------------------------------------

export interface CompareRequestDTO {
  query: string;
  limit?: number;
}

export interface CompareResponseDTO {
  query: string;
  /** Resultado de `content ILIKE '%query%'`, ordenado por quality_score. */
  keyword: SearchResultDTO[];
  /** Resultado de busca vetorial por similaridade de cosseno. */
  semantic: SearchResultDTO[];
}

// ---------------------------------------------------------------------------
// GET /api/health
// ---------------------------------------------------------------------------

export interface HealthResponseDTO {
  status: "ok" | "degraded";
  database: boolean;
  timestamp: string;
}

// ---------------------------------------------------------------------------
// Erros
// ---------------------------------------------------------------------------

/** Formato padronizado de erro retornado por qualquer endpoint da API. */
export interface ApiErrorDTO {
  error: string;
  message: string;
  details?: unknown;
}
