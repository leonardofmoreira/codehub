import { config } from "dotenv";
import { resolve } from "node:path";

/**
 * Carrega o `.env` da raiz do monorepo. Isolado em seu próprio módulo (em vez de
 * uma chamada solta entre imports em `ingest.ts`) de propósito: bundlers/loaders
 * baseados em esbuild (como o `tsx`, usado em `npm run ingest`) podem içar
 * (hoist) as declarações `import` para antes de qualquer código executável
 * intercalado entre elas — o que faria essa chamada rodar DEPOIS de `./db` já
 * ter sido avaliado (e já ter lançado por não achar `DATABASE_URL`). Importar
 * este módulo como o primeiro `import` do arquivo garante que seu efeito
 * colateral (popular `process.env`) aconteça antes de qualquer outro módulo do
 * projeto ser avaliado, já que um `import` sempre espera o módulo importado
 * terminar de rodar antes de seguir para o próximo — essa garantia (ao
 * contrário da ordem entre instruções soltas) não é ambígua.
 */
config({ path: resolve(__dirname, "../../../.env") });
