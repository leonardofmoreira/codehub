import { logger } from "./logger";

export interface RetryOptions {
  /** Número máximo de tentativas, incluindo a primeira. */
  maxAttempts?: number;
  /** Atraso base em ms; cresce exponencialmente a cada tentativa (backoff). */
  baseDelayMs?: number;
  /** Só tenta de novo se essa função retornar true para o erro capturado. */
  shouldRetry?: (err: unknown) => boolean;
}

const defaultShouldRetry = (err: unknown): boolean => {
  // A SDK da Anthropic expõe `status` no erro para respostas HTTP não-2xx.
  // 429 = rate limit, 5xx = erro transitório do lado do provedor — ambos valem
  // retry. 4xx (exceto 429) normalmente é erro do nosso request (ex: prompt
  // inválido) e tentar de novo não vai mudar o resultado.
  const status = (err as { status?: number })?.status;
  if (typeof status === "number") {
    return status === 429 || status >= 500;
  }
  // Erros de rede (sem `status`, ex: ECONNRESET) também merecem retry.
  return true;
};

/**
 * Executa `fn` com backoff exponencial + jitter em caso de falha.
 *
 * Por que backoff exponencial e não um intervalo fixo: se a causa da falha for o
 * provedor sob rate limit ou sobrecarga, martelar com o mesmo intervalo fixo
 * (ex: sempre 1s) mantém a pressão constante sobre um serviço que já está
 * struggling. Dobrar o atraso a cada tentativa (1s, 2s, 4s...) dá tempo do
 * problema se resolver do outro lado. O "jitter" (variação aleatória) evita que,
 * se várias requisições falharem juntas, todas tentem de novo exatamente no
 * mesmo instante (efeito manada / thundering herd).
 */
export async function withRetry<T>(fn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const { maxAttempts = 3, baseDelayMs = 500, shouldRetry = defaultShouldRetry } = options;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const isLastAttempt = attempt === maxAttempts;

      if (isLastAttempt || !shouldRetry(err)) {
        throw err;
      }

      const exponentialDelay = baseDelayMs * 2 ** (attempt - 1);
      const jitter = Math.random() * baseDelayMs;
      const delayMs = exponentialDelay + jitter;

      logger.warn(
        { attempt, maxAttempts, delayMs: Math.round(delayMs), err },
        "Tentativa falhou, aguardando antes de tentar novamente"
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  // Inalcançável na prática (o loop sempre retorna ou lança), mas satisfaz o
  // checker de tipos de que a função sempre retorna T ou lança.
  throw lastError;
}
