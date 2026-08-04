import type { GenerateAnswerParams, LLMProvider } from "./llm-provider.interface";

/**
 * Implementação de `LLMProvider` que não chama nenhuma API externa — monta uma
 * resposta a partir dos próprios chunks recuperados pela busca vetorial, sem
 * geração de linguagem natural de verdade.
 *
 * Existe para dois usos legítimos, não é um placeholder esquecido: (1) permite
 * rodar e demonstrar a tela de chat inteira (busca vetorial real + citação de
 * fontes real) sem precisar de uma chave da Anthropic configurada — útil para
 * clonar o repo e ver a UI funcionando antes de decidir se vale pagar por uma
 * chave; (2) prova que a abstração `LLMProvider` (ver `llm-provider.interface.ts`)
 * realmente desacopla o resto do backend de um provedor específico — trocar de
 * `AnthropicLLMProvider` para este é literalmente uma linha em
 * `llm-provider.factory.ts`, nada mais muda.
 */
export class MockLLMProvider implements LLMProvider {
  async generateAnswer({ question, context }: GenerateAnswerParams): Promise<string> {
    if (context.length === 0) {
      return (
        `[Modo demo — sem LLM real conectado]\n\n` +
        `Não encontrei nenhuma fonte relevante na base de conhecimento para responder "${question}". ` +
        `Configure ANTHROPIC_API_KEY e troque LLM_PROVIDER para "anthropic" para obter uma resposta gerada de verdade.`
      );
    }

    const citations = context.map((chunk, i) => `[Fonte ${i + 1}] ${chunk.title}`).join("\n");

    return (
      `[Modo demo — resposta simulada, sem chamada real a um LLM]\n\n` +
      `Com base nas fontes mais relevantes encontradas pela busca vetorial para "${question}", ` +
      `o trecho mais próximo é da Fonte 1: "${context[0]?.content.slice(0, 220)}…"\n\n` +
      `Numa resposta real, o Claude sintetizaria essas fontes em texto corrido, citando-as pelo número. ` +
      `Fontes usadas como contexto:\n${citations}`
    );
  }
}
