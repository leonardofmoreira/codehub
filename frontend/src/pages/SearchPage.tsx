import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import { SearchBar } from "../components/search/SearchBar";
import { SearchResultRow } from "../components/search/SearchResultRow";
import { ErrorBanner } from "../components/ErrorBanner";

/**
 * Busca semântica pura, sem LLM — existe para demonstrar isoladamente o que a
 * busca vetorial retorna (chunks ranqueados por similaridade de cosseno), sem o
 * "verniz" de uma resposta gerada por cima. É o contraponto visual da tela de
 * chat: aqui, o que se vê é exatamente o resultado bruto de `embedding <=> query`.
 */
export function SearchPage() {
  const [query, setQuery] = useState("");
  const searchMutation = useMutation({ mutationFn: (q: string) => api.search({ query: q, limit: 10 }) });

  function handleSearch(): void {
    if (query.trim()) searchMutation.mutate(query);
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink-900 dark:text-ink-50">Busca semântica</h1>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
          Busca vetorial pura (pgvector), sem passar por um LLM — o ranking é 100% determinado pela distância de
          cosseno entre o embedding da sua busca e os embeddings da base.
        </p>
      </div>

      <SearchBar value={query} onChange={setQuery} onSubmit={handleSearch} disabled={searchMutation.isPending} />

      {searchMutation.isError && (
        <ErrorBanner
          message={
            searchMutation.error instanceof ApiError
              ? searchMutation.error.body.message
              : "Não foi possível concluir a busca. Tente novamente."
          }
        />
      )}

      {searchMutation.isPending && (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-ink-100 dark:bg-ink-800" />
          ))}
        </div>
      )}

      {searchMutation.isSuccess && (
        <div className="space-y-3">
          {searchMutation.data.results.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-400">Nenhum resultado encontrado para essa busca.</p>
          ) : (
            searchMutation.data.results.map((result, i) => (
              <SearchResultRow key={result.id} result={result} rank={i + 1} />
            ))
          )}
        </div>
      )}
    </div>
  );
}
