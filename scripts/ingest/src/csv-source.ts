import { createReadStream } from "node:fs";
import { parse } from "csv-parse";

/**
 * Formato aproximado do CSV do Kaggle ("60k Stack Overflow Questions with Quality
 * Rating" ou datasets similares). Nem toda coluna existe em toda variante do
 * dataset — por isso todas são opcionais aqui, e a filtragem de qualidade
 * (`passesQualityFilter`) se adapta ao que estiver disponível.
 */
export interface RawCsvRow {
  Id?: string;
  Title?: string;
  Body?: string;
  Tags?: string;
  Score?: string;
  Y?: string;
}

export interface QualityFilterOptions {
  minScore?: number;
  qualityLabel?: string;
}

/**
 * Decide se uma linha do CSV é "boa o suficiente" para entrar na base de
 * conhecimento. Duas estratégias, escolhidas conforme as colunas presentes:
 *
 *  - Se existir `Score` e `minScore` foi passado: mantém posts com Score >= minScore
 *    (proxy de qualidade por voto da comunidade do Stack Overflow).
 *  - Senão, se existir `Y` (rótulo de qualidade: "HQ" = high quality, "LQ_EDIT",
 *    "LQ_CLOSE"): mantém apenas o rótulo pedido (default "HQ").
 *
 * Sem nenhuma das duas colunas, todas as linhas passam (com um aviso emitido uma
 * vez pelo chamador) — melhor processar tudo do que falhar silenciosamente.
 */
export function passesQualityFilter(row: RawCsvRow, options: QualityFilterOptions): boolean {
  if (options.minScore !== undefined && row.Score !== undefined) {
    const score = Number(row.Score);
    return Number.isFinite(score) && score >= options.minScore;
  }
  if (options.qualityLabel && row.Y !== undefined) {
    return row.Y === options.qualityLabel;
  }
  return true;
}

/**
 * Lê o CSV como um stream e o expõe como um async generator de linhas.
 *
 * Por que streaming e não `fs.readFileSync` + parse síncrono: o dataset alvo tem
 * dezenas de milhares de linhas; ler o arquivo inteiro para a memória antes de
 * processar qualquer linha desperdiça memória proporcionalmente ao tamanho do
 * arquivo. Com um stream, processamos (e liberamos) uma linha de cada vez —
 * o uso de memória do processo fica praticamente constante independente do
 * tamanho do CSV.
 */
export async function* readCsvRows(filePath: string): AsyncGenerator<RawCsvRow> {
  const stream = createReadStream(filePath).pipe(
    parse({
      columns: true,
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
    })
  );

  for await (const row of stream) {
    yield row as RawCsvRow;
  }
}
