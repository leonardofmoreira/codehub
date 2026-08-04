/** Barra de progresso horizontal representando visualmente o score de similaridade [0, 1]. */
export function SimilarityBar({ similarity }: { similarity: number }) {
  const percent = Math.round(similarity * 100);
  const tone = percent >= 80 ? "bg-emerald-500" : percent >= 60 ? "bg-brand-500" : "bg-ink-400 dark:bg-ink-500";

  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-ink-200 dark:bg-ink-700">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${percent}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-ink-500 dark:text-ink-400">
        {percent}%
      </span>
    </div>
  );
}
