import { env } from "../../config/env";
import { AnthropicLLMProvider } from "./anthropic-llm.provider";
import { MockLLMProvider } from "./mock-llm.provider";
import type { LLMProvider } from "./llm-provider.interface";

/**
 * Único ponto do código que decide *qual* implementação de LLMProvider é usada,
 * a partir de `LLM_PROVIDER` (env). Se um dia entrar um terceiro provedor
 * (OpenAI, Bedrock, um modelo local via Ollama), este é o único arquivo que
 * precisa de um novo `case` — nenhuma mudança no resto do backend.
 */
export function createLLMProvider(): LLMProvider {
  switch (env.LLM_PROVIDER) {
    case "mock":
      return new MockLLMProvider();
    case "anthropic":
      return new AnthropicLLMProvider();
  }
}
