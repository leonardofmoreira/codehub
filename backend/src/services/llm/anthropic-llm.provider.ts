import Anthropic from "@anthropic-ai/sdk";
import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { withRetry } from "../../utils/retry";
import { ExternalServiceError } from "../../utils/errors";
import type { GenerateAnswerParams, LLMProvider } from "./llm-provider.interface";

/**
 * Monta o prompt de sistema no padrão RAG: instrui o modelo a responder com base
 * no CONTEXTO fornecido (os chunks recuperados pela busca vetorial) e a admitir
 * quando o contexto não é suficiente, em vez de "alucinar" uma resposta genérica.
 *
 * Isso é o que diferencia esse fluxo de uma chamada solta ao LLM: em vez de confiar
 * apenas no conhecimento pré-treinado do modelo (que pode estar desatualizado ou
 * genérico demais), a gente injeta trechos reais e específicos do nosso dataset de
 * Stack Overflow como fonte primária — daí "Retrieval-Augmented Generation".
 */
function buildSystemPrompt(context: GenerateAnswerParams["context"]): string {
  if (context.length === 0) {
    return [
      "Você é o assistente do CodeHub, especialista em boas práticas de programação.",
      "Nenhum trecho relevante foi encontrado na base de conhecimento para esta pergunta.",
      "Responda com seu conhecimento geral, mas deixe claro que a resposta não é",
      "embasada em uma fonte específica do acervo do CodeHub.",
    ].join(" ");
  }

  const contextBlock = context
    .map((chunk, i) => `[Fonte ${i + 1}] ${chunk.title}\n${chunk.content}`)
    .join("\n\n---\n\n");

  return [
    "Você é o assistente do CodeHub, especialista em boas práticas de programação.",
    "Responda à pergunta do usuário usando PRIORITARIAMENTE as fontes abaixo, que",
    "vieram de perguntas e respostas reais do Stack Overflow. Cite a fonte pelo número",
    "(ex: 'conforme a Fonte 2') quando usar informação dela diretamente.",
    "Se as fontes não cobrirem a pergunta, diga isso explicitamente antes de",
    "complementar com conhecimento geral — nunca apresente uma suposição como se",
    "estivesse nas fontes.",
    "",
    "=== FONTES ===",
    contextBlock,
  ].join("\n");
}

/** Implementação de LLMProvider sobre a API da Anthropic (Claude). */
export class AnthropicLLMProvider implements LLMProvider {
  private readonly client: Anthropic;

  constructor() {
    this.client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  }

  async generateAnswer({ question, history, context }: GenerateAnswerParams): Promise<string> {
    const systemPrompt = buildSystemPrompt(context);

    const messages: Anthropic.MessageParam[] = [
      ...history.map((turn) => ({ role: turn.role, content: turn.content }) satisfies Anthropic.MessageParam),
      { role: "user" as const, content: question },
    ];

    try {
      // withRetry cobre 429 (rate limit) e 5xx transitórios com backoff exponencial —
      // ver utils/retry.ts para o racional completo.
      const response = await withRetry(() =>
        this.client.messages.create({
          model: env.ANTHROPIC_MODEL,
          max_tokens: env.ANTHROPIC_MAX_TOKENS,
          system: systemPrompt,
          messages,
        })
      );

      const textBlock = response.content.find((block) => block.type === "text");
      if (!textBlock || textBlock.type !== "text") {
        throw new ExternalServiceError("Resposta da Anthropic não continha texto");
      }
      return textBlock.text;
    } catch (err) {
      if (err instanceof ExternalServiceError) throw err;
      logger.error({ err }, "Falha ao chamar a API da Anthropic");
      throw new ExternalServiceError("Falha ao gerar resposta com o modelo de linguagem", {
        cause: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
