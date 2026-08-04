import type { Request, Response } from "express";
import { z } from "zod";
import type { ChatResponseDTO } from "@codehub/shared";
import { chatService } from "../services/chat.service";

/** Schema de validação de POST /api/chat — espelha `ChatRequestDTO` do pacote shared. */
export const chatRequestSchema = z.object({
  message: z.string().trim().min(1, "message não pode ser vazio").max(2000, "message muito longo"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })
    )
    .max(20, "histórico muito longo") // limita o contexto enviado ao LLM (custo/latência)
    .optional(),
});

export async function chatController(req: Request, res: Response): Promise<void> {
  const { message, history } = req.body as z.infer<typeof chatRequestSchema>;
  const result: ChatResponseDTO = await chatService.answer(message, history ?? []);
  res.status(200).json(result);
}
