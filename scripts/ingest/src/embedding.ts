import "@tensorflow/tfjs-node";
import * as use from "@tensorflow-models/universal-sentence-encoder";

/**
 * Wrapper do Universal Sentence Encoder específico deste pacote de ingestão.
 *
 * Esta é intencionalmente uma cópia enxuta de `backend/src/services/embedding.service.ts`
 * (mesmo modelo, mesma explicação do que é um embedding — ver aquele arquivo para o
 * racional completo), não uma dependência dele: a ingestão é um job batch standalone,
 * que roda sob demanda e não faz parte do processo de longa duração da API. Acoplar
 * os dois exigiria que o script de ingestão importasse (e portanto buildasse) o
 * backend inteiro para reusar ~30 linhas — a duplicação aqui é deliberada e barata
 * de manter sincronizada, já que o "contrato" (texto in, vetor 512-d out) é estável.
 */
let modelPromise: Promise<use.UniversalSentenceEncoder> | null = null;

function getModel(): Promise<use.UniversalSentenceEncoder> {
  if (!modelPromise) {
    modelPromise = use.load();
  }
  return modelPromise;
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const model = await getModel();

  const tensor = await model.embed(texts);
  try {
    return await tensor.array();
  } finally {
    tensor.dispose(); // libera a memória do tensor fora do heap do V8 — ver embedding.service.ts
  }
}
