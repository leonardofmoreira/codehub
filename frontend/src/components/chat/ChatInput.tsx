import { useRef, type KeyboardEvent } from "react";
import { SendHorizonal } from "lucide-react";

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
}

const MAX_TEXTAREA_HEIGHT_PX = 200;

export function ChatInput({ value, onChange, onSubmit, disabled }: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleInput(): void {
    const el = textareaRef.current;
    if (!el) return;
    // Auto-resize: zera a altura antes de medir `scrollHeight`, senão o navegador
    // reporta a altura antiga (o elemento nunca "encolhe" sozinho ao apagar texto).
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT_PX)}px`;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    // Enter envia; Shift+Enter quebra linha — convenção padrão de chat (ChatGPT, Slack, etc).
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (value.trim() && !disabled) onSubmit();
    }
  }

  return (
    <div className="flex items-end gap-2 rounded-2xl border border-ink-200 bg-white p-2 shadow-sm transition-colors focus-within:border-brand-400 dark:border-ink-700 dark:bg-ink-900">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          handleInput();
        }}
        onKeyDown={handleKeyDown}
        rows={1}
        placeholder="Pergunte sobre boas práticas de programação..."
        className="max-h-[200px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-ink-800 placeholder:text-ink-400 focus:outline-none dark:text-ink-100"
      />
      <button
        type="button"
        onClick={onSubmit}
        disabled={disabled || !value.trim()}
        aria-label="Enviar mensagem"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white transition-all hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-ink-300 disabled:text-ink-500 dark:disabled:bg-ink-700 dark:disabled:text-ink-500"
      >
        <SendHorizonal size={16} />
      </button>
    </div>
  );
}
