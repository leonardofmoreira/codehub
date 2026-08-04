import { useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { ListFilter, Sparkles } from "lucide-react";
import type { SearchResultDTO } from "@codehub/shared";
import { api, ApiError } from "../api/client";
import { SearchBar } from "../components/search/SearchBar";
import { SearchResultRow } from "../components/search/SearchResultRow";
import { ErrorBanner } from "../components/ErrorBanner";

function ResultColumn({
  icon,
  title,
  description,
  results,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  results: SearchResultDTO[];
}) {
  return (
    <div className="flex-1 space-y-3">
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="font-display text-sm font-semibold text-ink-900 dark:text-ink-50">{title}</h2>
      </div>
      <p className="text-xs text-ink-500 dark:text-ink-400">{description}</p>
      <div className="space-y-3">
        {results.length === 0 ? (
          <p className="rounded-xl border border-dashed border-ink-200 py-8 text-center text-sm text-ink-400 dark:border-ink-700">
            Nenhum resultado.
          </p>
        ) : (
          results.map((result, i) => <SearchResultRow key={result.id} result={result} rank={i + 1} />)
        )}
      </div>
    </div>
  );
}

/**
 * Coloca lado a lado busca por palavra-chave (ILIKE) e busca semântica (pgvector)
 * para o mesmo termo — o objetivo é tornar visível o problema que a busca vetorial
 * resolve: ILIKE só encontra correspondência literal de substring; a busca
 * semântica encontra significado equivalente mesmo com vocabulário diferente.
 */
export function ComparePage() {
  const [query, setQuery] = useState("");
  const compareMutation = useMutation({ mutationFn: (q: string) => api.compare({ query: q, limit: 8 }) });

  function handleSearch(): void {
    if (query.trim()) compareMutation.mutate(query);
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink-900 dark:text-ink-50">
          Palavra-chave vs. semântica
        </h1>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
          Mesma busca, dois motores diferentes — compare os resultados lado a lado.
        </p>
      </div>

      <SearchBar
        value={query}
        onChange={setQuery}
        onSubmit={handleSearch}
        disabled={compareMutation.isPending}
        placeholder='Try something like "why does my React component keep re-rendering infinitely"...'
      />

      {compareMutation.isError && (
        <ErrorBanner
          message={
            compareMutation.error instanceof ApiError
              ? compareMutation.error.body.message
              : "Não foi possível concluir a comparação. Tente novamente."
          }
        />
      )}

      {compareMutation.isPending && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {[0, 1].map((col) => (
            <div key={col} className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl bg-ink-100 dark:bg-ink-800" />
              ))}
            </div>
          ))}
        </div>
      )}

      {compareMutation.isSuccess && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <ResultColumn
            icon={<ListFilter size={16} className="text-ink-400" />}
            title="Busca por palavra-chave (ILIKE)"
            description="Encontra apenas correspondência literal da substring no texto."
            results={compareMutation.data.keyword}
          />
          <ResultColumn
            icon={<Sparkles size={16} className="text-brand-500" />}
            title="Busca semântica (pgvector)"
            description="Encontra significado equivalente, mesmo com palavras diferentes."
            results={compareMutation.data.semantic}
          />
        </div>
      )}
    </div>
  );
}
