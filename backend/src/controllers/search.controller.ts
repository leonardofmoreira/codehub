import type { Request, Response } from "express";
import { z } from "zod";
import type { CompareResponseDTO, SearchResponseDTO } from "@codehub/shared";
import { searchService } from "../services/search.service";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

export const searchRequestSchema = z.object({
  query: z.string().trim().min(1, "query não pode ser vazia").max(500, "query muito longa"),
  limit: z.coerce.number().int().positive().max(MAX_LIMIT).default(DEFAULT_LIMIT),
});

export async function searchController(req: Request, res: Response): Promise<void> {
  const { query, limit } = req.body as z.infer<typeof searchRequestSchema>;
  const results = await searchService.semanticSearch(query, limit);
  const response: SearchResponseDTO = { query, results };
  res.status(200).json(response);
}

export async function compareController(req: Request, res: Response): Promise<void> {
  const { query, limit } = req.body as z.infer<typeof searchRequestSchema>;
  const { keyword, semantic } = await searchService.compare(query, limit);
  const response: CompareResponseDTO = { query, keyword, semantic };
  res.status(200).json(response);
}
