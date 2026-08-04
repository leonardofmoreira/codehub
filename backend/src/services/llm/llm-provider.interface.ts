/** Um chunk de conhecimento já recuperado da busca vetorial, pronto para virar contexto do prompt. */
export interface RetrievedContext {
  title: string;
  content: string;
  url: string | null;
}

export interface ConversationTurn {
  role: "user" | "assistant";
  content: string;
}

export interface GenerateAnswerParams {
  /** Pergunta atual do usuário. */
  question: string;
  /** Histórico da conversa até aqui (sem a pergunta atual). */
  history: ConversationTurn[];
  /** Chunks retornados pela busca vetorial, usados para embasar a resposta (RAG). */
  context: RetrievedContext[];
}

/**
 * Porta de saída para "qualquer coisa que gere texto a partir de um prompt".
 *
 * Por que essa interface existe em vez de chamar o SDK da Anthropic direto do
 * `chat.service.ts`: é a aplicação do Dependency Inversion Principle — o serviço de
 * chat depende apenas deste contrato, não de uma SDK específica. Trocar de provedor
 * (Anthropic → OpenAI, Bedrock, um modelo local via Ollama, etc.) no futuro significa
 * escrever uma nova classe que implementa `LLMProvider` e trocar uma linha na factory
 * (`llm-provider.factory.ts`) — nenhuma mudança no resto do backend.
 */
export interface LLMProvider {
  generateAnswer(params: GenerateAnswerParams): Promise<string>;
}
