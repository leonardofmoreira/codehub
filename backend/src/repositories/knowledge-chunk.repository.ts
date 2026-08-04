import { pool } from "../db/pool";

/** Linha crua da tabela `knowledge_chunks`, como o driver `pg` a devolve. */
export interface KnowledgeChunkRow {
  id: number;
  source_title: string;
  content: string;
  source_url: string | null;
  tags: string[];
  quality_score: number | null;
}

/** Resultado de uma busca vetorial: a linha + a distância de cosseno bruta retornada pelo pgvector. */
export interface KnowledgeChunkWithDistance extends KnowledgeChunkRow {
  distance: number;
}

const SNIPPET_MAX_LENGTH = 280;

/**
 * Formata um array de números no formato textual que o pgvector espera para um
 * literal de `vector` (`[0.123,-0.456,...]`), para usarmos como parâmetro de query
 * com cast explícito (`$1::vector`). O driver `pg` não tem um tipo nativo para
 * `vector`, então tratamos o parâmetro como texto e deixamos o Postgres fazer o cast.
 */
function toPgVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

/** Corta o conteúdo para um trecho curto de exibição, sem quebrar no meio de uma palavra. */
export function toSnippet(content: string, maxLength = SNIPPET_MAX_LENGTH): string {
  if (content.length <= maxLength) return content;
  const truncated = content.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(" ");
  return `${truncated.slice(0, lastSpace > 0 ? lastSpace : maxLength)}…`;
}

/**
 * Repositório de acesso à tabela `knowledge_chunks`.
 *
 * Camada deliberadamente fina: cada método é uma query parametrizada e comentada,
 * sem abstrações de ORM escondendo o SQL — o objetivo do projeto é deixar visível
 * exatamente como o pgvector é usado, não escondê-lo atrás de um `.findMany()` genérico.
 */
export const knowledgeChunkRepository = {
  /**
   * Busca semântica: ordena a tabela inteira (ou, com o índice ivfflat, os clusters
   * mais próximos) pela distância de cosseno entre `embedding` e cada linha.
   *
   * O operador `<=>` é fornecido pelo pgvector e calcula `1 - similaridade_de_cosseno`
   * diretamente no banco — muito mais eficiente do que trazer todos os vetores para a
   * aplicação e calcular a distância em JavaScript.
   */
  async findSimilar(embedding: number[], limit: number): Promise<KnowledgeChunkWithDistance[]> {
    const result = await pool.query<KnowledgeChunkWithDistance>(
      `SELECT
         id,
         source_title,
         content,
         source_url,
         tags,
         quality_score,
         embedding <=> $1::vector AS distance
       FROM knowledge_chunks
       ORDER BY embedding <=> $1::vector
       LIMIT $2`,
      [toPgVectorLiteral(embedding), limit]
    );
    return result.rows;
  },

  /**
   * Busca tradicional por palavra-chave, para o endpoint de comparação. Propositalmente
   * "burra" (sem stemming, sem relevância semântica): `ILIKE '%termo%'` só confirma que
   * a substring aparece literalmente no texto. É essa limitação — não encontrar
   * "memory leak" ao buscar por "vazamento de memória" — que a busca vetorial resolve.
   */
  async findByKeyword(query: string, limit: number): Promise<KnowledgeChunkRow[]> {
    // Escapa os curingas do próprio ILIKE ('%' e '_') que possam vir dentro do termo
    // de busca do usuário — sem isso, buscar por "50%" viraria um padrão com curinga
    // solto no meio. O parâmetro em si já é seguro contra SQL injection por ser
    // passado via placeholder ($1), isso aqui é só sobre a semântica do padrão.
    const escaped = query.replace(/[%_]/g, (char) => `\\${char}`);
    const result = await pool.query<KnowledgeChunkRow>(
      `SELECT id, source_title, content, source_url, tags, quality_score
       FROM knowledge_chunks
       WHERE content ILIKE $1 OR source_title ILIKE $1
       ORDER BY quality_score DESC NULLS LAST
       LIMIT $2`,
      [`%${escaped}%`, limit]
    );
    return result.rows;
  },
};
