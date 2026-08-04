import type { Request, Response } from "express";
import type { HealthResponseDTO } from "@codehub/shared";
import { checkDatabaseConnection } from "../db/pool";

export async function healthController(_req: Request, res: Response): Promise<void> {
  const database = await checkDatabaseConnection();
  const body: HealthResponseDTO = {
    status: database ? "ok" : "degraded",
    database,
    timestamp: new Date().toISOString(),
  };
  // Mesmo "degraded" retorna 200: o healthcheck do docker-compose só precisa saber
  // se o processo HTTP está de pé; o campo `database` no corpo informa o estado real
  // sem derrubar o container por uma falha momentânea de conexão com o banco.
  res.status(200).json(body);
}
