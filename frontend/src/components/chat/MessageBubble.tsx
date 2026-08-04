import { AlertTriangle } from "lucide-react";
import type { ChatMessage } from "../../types/chat";
import { SourceCard } from "../SourceCard";

export function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  if (message.isError) {
    return (
      <div className="flex items-start gap-2 rounded-2xl rounded-tl-sm border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-600 dark:text-red-400">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <p>{message.content}</p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-3 ${isUser ? "items-end" : "items-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "rounded-tr-sm bg-brand-500 text-white"
            : "rounded-tl-sm bg-ink-100 text-ink-800 dark:bg-ink-800 dark:text-ink-100"
        }`}
      >
        {message.content}
      </div>

      {!isUser && message.sources && message.sources.length > 0 && (
        <div className="grid w-full max-w-[85%] gap-2 sm:grid-cols-2">
          {message.sources.map((source, i) => (
            <SourceCard key={source.id} source={source} label={`Fonte ${i + 1}`} />
          ))}
        </div>
      )}
    </div>
  );
}
