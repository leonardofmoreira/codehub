import { ExternalLink } from "lucide-react";
import type { SourceDTO } from "@codehub/shared";

interface SourceCardProps {
  source: SourceDTO;
  /** Rótulo do card (ex: "Fonte 1"), opcional — usado no chat para casar com a citação do LLM. */
  label?: string;
}

/** Escolhe uma cor para o badge de similaridade conforme a faixa de relevância. */
function similarityTone(similarity: number): string {
  if (similarity >= 0.8) return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400";
  if (similarity >= 0.6) return "bg-brand-500/15 text-brand-600 dark:text-brand-300";
  return "bg-ink-200 text-ink-600 dark:bg-ink-700 dark:text-ink-300";
}

export function SourceCard({ source, label }: SourceCardProps) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-ink-200 bg-white p-3.5 transition-colors hover:border-brand-300 dark:border-ink-800 dark:bg-ink-900 dark:hover:border-brand-600/60">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-ink-400 dark:text-ink-500">
          {label && <span>{label}</span>}
        </div>
        {source.similarity !== null && (
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${similarityTone(source.similarity)}`}>
            {Math.round(source.similarity * 100)}% relevante
          </span>
        )}
      </div>

      <p className="line-clamp-2 font-display text-sm font-semibold leading-snug text-ink-900 dark:text-ink-50">
        {source.title}
      </p>
      <p className="line-clamp-3 text-xs leading-relaxed text-ink-500 dark:text-ink-400">{source.snippet}</p>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {source.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-ink-100 px-1.5 py-0.5 text-[11px] font-medium text-ink-500 dark:bg-ink-800 dark:text-ink-400"
            >
              {tag}
            </span>
          ))}
        </div>
        {source.url && (
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-300"
          >
            Ver original <ExternalLink size={12} />
          </a>
        )}
      </div>
    </div>
  );
}
