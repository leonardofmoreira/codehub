import type {
  ApiErrorDTO,
  ChatRequestDTO,
  ChatResponseDTO,
  CompareRequestDTO,
  CompareResponseDTO,
  HealthResponseDTO,
  SearchRequestDTO,
  SearchResponseDTO,
} from "@codehub/shared";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

/** Erro de aplicação lançado quando a API responde com um status não-2xx. */
export class ApiError extends Error {
  constructor(readonly status: number, readonly body: ApiErrorDTO) {
    super(body.message);
    this.name = "ApiError";
  }
}

/**
 * Wrapper fino sobre `fetch` que centraliza: base URL, serialização JSON e
 * conversão de respostas de erro em `ApiError` tipada — para os hooks do
 * react-query poderem distinguir "erro de rede" de "erro de validação da API"
 * sem cada chamador reimplementar o parsing do corpo de erro.
 */
async function request<TResponse>(path: string, body?: unknown): Promise<TResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // TypeError do fetch (rede indisponível, backend fora do ar, CORS bloqueado)
    // não tem corpo JSON para parsear — normalizamos para o mesmo formato de erro.
    throw new ApiError(0, { error: "NETWORK_ERROR", message: "Não foi possível conectar ao servidor do CodeHub." });
  }

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as ApiErrorDTO | null;
    throw new ApiError(
      response.status,
      errorBody ?? { error: "UNKNOWN_ERROR", message: "Erro desconhecido ao comunicar com a API." }
    );
  }

  return response.json() as Promise<TResponse>;
}

export const api = {
  chat: (payload: ChatRequestDTO) => request<ChatResponseDTO>("/api/chat", payload),
  search: (payload: SearchRequestDTO) => request<SearchResponseDTO>("/api/search", payload),
  compare: (payload: CompareRequestDTO) => request<CompareResponseDTO>("/api/search/compare", payload),
  health: () => request<HealthResponseDTO>("/api/health"),
};
