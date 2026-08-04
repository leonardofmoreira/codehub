import "@tensorflow/tfjs-node"; // registra o backend nativo (bindings C++) antes de qualquer uso do tfjs
import * as use from "@tensorflow-models/universal-sentence-encoder";
import { logger } from "../utils/logger";

/**
 * EmbeddingService — carrega o Universal Sentence Encoder (USE) e o expõe como
 * um singleton para o resto do backend.
 *
 * O que é o USE, resumido: é uma rede neural treinada pelo Google para mapear
 * frases inteiras (não palavras isoladas, como o Word2Vec fazia) em um vetor denso
 * de 512 números de ponto flutuante. Frases com significado semântico parecido
 * (ex: "vazamento de memória em closures" e "closures causando memory leak")
 * acabam em pontos próximos nesse espaço de 512 dimensões, mesmo compartilhando
 * poucas palavras literalmente — é isso que torna a busca "semântica" e não apenas
 * "por palavra-chave".
 *
 * Por que carregar o modelo uma única vez (singleton) e não a cada requisição:
 * carregar os pesos do modelo (~30MB) e inicializar o grafo de execução do
 * TensorFlow custa algo entre 1 e 3 segundos. Fazer isso a cada requisição HTTP
 * tornaria a API inutilizável; carregando uma vez no boot do processo e reusando
 * a instância, cada chamada subsequente de `embed()` é só inferência (tipicamente
 * dezenas de milissegundos por frase na CPU).
 *
 * "100% local": @tensorflow/tfjs-node roda o modelo com bindings nativos em C++
 * (libtensorflow) — nenhuma chamada de rede acontece para *calcular* um embedding.
 * A única rede envolvida é o download único dos pesos do modelo do TF-Hub, na
 * primeira vez que `load()` roda (depois fica em cache local do tfjs-node).
 */
class EmbeddingService {
  private modelPromise: Promise<use.UniversalSentenceEncoder> | null = null;

  /** Carrega (ou reaproveita) a instância do modelo. Seguro para chamar concorrentemente. */
  private async getModel(): Promise<use.UniversalSentenceEncoder> {
    if (!this.modelPromise) {
      logger.info("Carregando modelo Universal Sentence Encoder (pode levar alguns segundos)...");
      this.modelPromise = use.load();
      this.modelPromise
        .then(() => logger.info("Modelo de embeddings carregado com sucesso"))
        .catch((err) => {
          logger.error({ err }, "Falha ao carregar o modelo de embeddings");
          // Permite que uma tentativa futura tente carregar de novo, em vez de
          // deixar o serviço permanentemente quebrado com uma promise rejeitada em cache.
          this.modelPromise = null;
        });
    }
    return this.modelPromise;
  }

  /** Aquece o modelo no boot do servidor, para a primeira requisição real não pagar o custo de load. */
  async warmUp(): Promise<void> {
    await this.getModel();
  }

  /**
   * Gera o embedding de um único texto.
   * Retorna um array simples de 512 números — o formato que o driver `pg` espera
   * para popular uma coluna `VECTOR(512)` do pgvector.
   */
  async embed(text: string): Promise<number[]> {
    const [vector] = await this.embedBatch([text]);
    if (!vector) {
      throw new Error("Falha ao gerar embedding: resultado vazio do modelo");
    }
    return vector;
  }

  /**
   * Gera embeddings para múltiplos textos de uma vez.
   *
   * Por que expor uma versão em lote além da versão única: o USE processa um
   * batch inteiro em uma única passada pelo grafo do TensorFlow, o que é
   * significativamente mais eficiente do que N chamadas sequenciais — crítico
   * no script de ingestão, que embeda milhares de chunks.
   */
  async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];

    const model = await this.getModel();

    // model.embed() retorna um tf.Tensor2D de shape [textos.length, 512].
    // Tensores do TensorFlow.js alocam memória fora do heap do V8 (em C++, ou em
    // GPU quando disponível) e precisam ser liberados manualmente com `.dispose()` —
    // o garbage collector do JS não sabe que essa memória existe. Usamos try/finally
    // para garantir a liberação mesmo se `.array()` lançar.
    const tensor = await model.embed(texts);
    try {
      // .array() materializa o tensor como number[][] "normal" do JS, desacoplando
      // o resto do código de qualquer detalhe do TensorFlow.
      const embeddings = await tensor.array();
      return embeddings;
    } finally {
      tensor.dispose();
    }
  }
}

/** Instância única compartilhada por todo o processo do backend. */
export const embeddingService = new EmbeddingService();
