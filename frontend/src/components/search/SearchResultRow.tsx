import { ExternalLink } from "lucide-react";
import type { SearchResultDTO } from "@codehub/shared";
import { SimilarityBar } from "./SimilarityBar";

export function SearchResultRow({ result, rank }: { result: SearchResultDTO; rank: number }) {
  return (
    <div className="flex gap-4 rounded-xl border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-900">
      <span className="mt-0.5 font-display text-sm font-semibold text-ink-300 dark:text-ink-600">
        {String(rank).padStart(2, "0")}
      </span>
      <div className="flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-ink-900 dark:text-ink-50">{result.title}</h3>
          {result.similarity !== null && <SimilarityBar similarity={result.similarity} />}
        </div>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-500 dark:text-ink-400">{result.snippet}</p>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {result.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-ink-100 px-1.5 py-0.5 text-[11px] font-medium text-ink-500 dark:bg-ink-800 dark:text-ink-400"
              >
                {tag}
              </span>
            ))}
          </div>
          {result.url && (
            <a
              href={result.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-300"
            >
              Ver original <ExternalLink size={12} />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
