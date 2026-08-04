import { Search } from "lucide-react";
import type { FormEvent } from "react";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  placeholder?: string;
}

export function SearchBar({ value, onChange, onSubmit, disabled, placeholder }: SearchBarProps) {
  function handleSubmit(event: FormEvent): void {
    event.preventDefault();
    if (value.trim() && !disabled) onSubmit();
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <div className="flex flex-1 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 transition-colors focus-within:border-brand-400 dark:border-ink-700 dark:bg-ink-900">
        <Search size={16} className="shrink-0 text-ink-400" />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? "Buscar na base de conhecimento..."}
          className="w-full bg-transparent text-sm text-ink-800 placeholder:text-ink-400 focus:outline-none dark:text-ink-100"
        />
      </div>
      <button
        type="submit"
        disabled={disabled || !value.trim()}
        className="rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-ink-300 disabled:text-ink-500 dark:disabled:bg-ink-700 dark:disabled:text-ink-500"
      >
        Buscar
      </button>
    </form>
  );
}
