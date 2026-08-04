import type { ChatRole, SourceDTO } from "@codehub/shared";

/**
 * Representação de uma mensagem no estado local do React — um superset de
 * `ChatMessageDTO` (do pacote shared) com campos que só existem no cliente
 * (id para `key`, fontes anexadas, flag de erro). Histórico vive só na sessão
 * (useState), sem persistência — por escolha do produto, não limitação técnica.
 */
export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  sources?: SourceDTO[];
  isError?: boolean;
}
