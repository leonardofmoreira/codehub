import { Router } from "express";
import { asyncHandler } from "../middleware/async-handler";
import { validateBody } from "../middleware/validate";
import { chatController, chatRequestSchema } from "../controllers/chat.controller";
import { compareController, searchController, searchRequestSchema } from "../controllers/search.controller";
import { healthController } from "../controllers/health.controller";

export const router = Router();

router.get("/health", asyncHandler(healthController));

router.post("/chat", validateBody(chatRequestSchema), asyncHandler(chatController));

router.post("/search", validateBody(searchRequestSchema), asyncHandler(searchController));
router.post("/search/compare", validateBody(searchRequestSchema), asyncHandler(compareController));
