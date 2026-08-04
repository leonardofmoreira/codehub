import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Globe2, Sparkles } from "lucide-react";
import { api, ApiError } from "../api/client";
import { ChatInput } from "../components/chat/ChatInput";
import { MessageBubble } from "../components/chat/MessageBubble";
import { TypingIndicator } from "../components/chat/TypingIndicator";
import type { ChatMessage } from "../types/chat";

// Em inglês de propósito: o modelo de embeddings (Universal Sentence Encoder,
// variante não-multilíngue) foi treinado majoritariamente em inglês, e a base de
// conhecimento (Stack Overflow) também é em inglês — perguntas em português
// produzem embeddings de qualidade sensivelmente pior, com scores de similaridade
// pouco discriminativos entre resultados certos e errados.
//
// Validadas manualmente contra o dataset real (60k Stack Overflow Questions,
// ~15k posts HQ após o filtro de qualidade) — perguntas curtas e genéricas
// demais (ex: "how to center a div with CSS") tendem a espalhar a similaridade
// por dezenas de posts quase empatados; estas três produzem um top-1 claramente
// destacado do resto.
const SUGGESTIONS = [
  "Why does npm install fail with a permission denied error?",
  "Why doesn't Docker's build cache detect my file changes?",
  "Why does my React component keep re-rendering?",
];

function newId(): string {
  return crypto.randomUUID();
}

export function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const scrollAnchorRef = useRef<HTMLDivElement>(null);

  const chatMutation = useMutation({
    mutationFn: (message: string) =>
      api.chat({
        message,
        // Envia só role+content para a API — os campos client-only (id, sources,
        // isError) não fazem parte do contrato ChatRequestDTO.
        history: messages.map(({ role, content }) => ({ role, content })),
      }),
  });

  useEffect(() => {
    scrollAnchorRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatMutation.isPending]);

  function handleSend(text?: string): void {
    const content = (text ?? input).trim();
    if (!content || chatMutation.isPending) return;

    const userMessage: ChatMessage = { id: newId(), role: "user", content };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");

    chatMutation.mutate(content, {
      onSuccess: (response) => {
        setMessages((prev) => [
          ...prev,
          { id: newId(), role: "assistant", content: response.answer, sources: response.sources },
        ]);
      },
      onError: (error) => {
        const friendlyMessage =
          error instanceof ApiError
            ? error.status === 0
              ? "Não foi possível conectar ao servidor do CodeHub. Verifique se o backend está no ar."
              : error.body.message
            : "Algo deu errado ao gerar a resposta. Tente novamente.";
        setMessages((prev) => [...prev, { id: newId(), role: "assistant", content: friendlyMessage, isError: true }]);
      },
    });
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto pb-4">
        {messages.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-20 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-500">
              <Sparkles size={22} />
            </div>
            <div>
              <h1 className="font-display text-xl font-semibold text-ink-900 dark:text-ink-50">
                Pergunte sobre boas práticas de programação
              </h1>
              <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
                Respostas embasadas em perguntas e respostas reais do Stack Overflow, via busca vetorial + LLM.
              </p>
            </div>
            <div className="flex max-w-md items-start gap-2 rounded-xl bg-brand-500/10 px-3.5 py-2.5 text-left text-xs text-brand-600 dark:text-brand-300">
              <Globe2 size={14} className="mt-0.5 shrink-0" />
              <span>Perguntas em inglês tendem a trazer resultados mais precisos — o modelo de embeddings é treinado majoritariamente nesse idioma.</span>
            </div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => handleSend(suggestion)}
                  className="rounded-full border border-ink-200 px-3.5 py-1.5 text-xs text-ink-600 transition-colors hover:border-brand-400 hover:text-brand-600 dark:border-ink-700 dark:text-ink-300 dark:hover:border-brand-500 dark:hover:text-brand-300"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {chatMutation.isPending && <TypingIndicator />}
        <div ref={scrollAnchorRef} />
      </div>

      <div className="sticky bottom-0 bg-gradient-to-t from-ink-50 pt-2 dark:from-ink-950">
        <ChatInput value={input} onChange={setInput} onSubmit={() => handleSend()} disabled={chatMutation.isPending} />
        <p className="mt-2 text-center text-[11px] text-ink-400 dark:text-ink-600">
          As respostas podem conter imprecisões — confira sempre as fontes citadas.
        </p>
      </div>
    </div>
  );
}
