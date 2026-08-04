import { config as loadDotenv } from "dotenv";
import { resolve } from "node:path";
import { z } from "zod";

/**
 * Carrega o `.env` da RAIZ do monorepo (não `backend/.env`) — é lá que o
 * `.env.example` documentado no README vive, compartilhado entre backend,
 * script de ingestão e docker-compose. `override: false` (padrão do dotenv)
 * garante que variáveis já setadas no ambiente (ex: pelo docker-compose)
 * continuem tendo prioridade sobre o arquivo.
 */
loadDotenv({ path: resolve(__dirname, "../../../.env") });

/**
 * Schema de validação das variáveis de ambiente.
 *
 * Por que validar no boot em vez de deixar `process.env.X` solto pelo código:
 * um `process.env.ANTHROPIC_API_KEY` undefined só falharia na primeira chamada ao
 * LLM, possivelmente minutos depois do deploy e no meio de uma requisição de usuário.
 * Validando tudo com zod na inicialização, o processo morre imediatamente com uma
 * mensagem clara de qual variável falta — falha rápida e legível, não um stack trace
 * genérico de "undefined is not a function" em produção.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3001),

  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL é obrigatória (ex: postgresql://user:pass@localhost:5432/codehub)"),

  // "mock" não chama nenhum LLM de verdade — só monta uma resposta a partir das
  // fontes recuperadas pela busca vetorial. Existe para dar pra rodar e demonstrar
  // a tela de chat inteira sem precisar de uma chave da Anthropic configurada
  // (ver MockLLMProvider). ANTHROPIC_API_KEY só é obrigatória quando este valor é
  // "anthropic" — a checagem é feita abaixo, fora do schema por campo, porque
  // depende do valor de OUTRO campo (zod faz isso com `.superRefine`).
  LLM_PROVIDER: z.enum(["anthropic", "mock"]).default("anthropic"),
  ANTHROPIC_API_KEY: z.string().optional().default(""),
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-5"),
  ANTHROPIC_MAX_TOKENS: z.coerce.number().int().positive().default(1024),

  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),

  /** Quantos chunks trazer da busca vetorial para embasar cada resposta do chat. */
  SEMANTIC_SEARCH_TOP_K: z.coerce.number().int().positive().default(5),
}).superRefine((data, ctx) => {
  if (data.LLM_PROVIDER === "anthropic" && data.ANTHROPIC_API_KEY.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["ANTHROPIC_API_KEY"],
      message: 'ANTHROPIC_API_KEY é obrigatória quando LLM_PROVIDER="anthropic" (ou troque para LLM_PROVIDER="mock" para rodar sem chave)',
    });
  }
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    // Formata os erros do zod de forma legível ao invés de despejar o objeto ZodError bruto.
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    // eslint-disable-next-line no-console -- ainda não temos o logger nesse ponto do boot
    console.error(`Configuração de ambiente inválida:\n${issues}`);
    process.exit(1);
  }

  return parsed.data;
}

export const env = loadEnv();
