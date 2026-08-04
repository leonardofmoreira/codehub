# node:20-bookworm-slim (não "-alpine"): @tensorflow/tfjs-node baixa um binário
# nativo pré-compilado (libtensorflow) que é linkado contra glibc. A musl libc do
# Alpine não é compatível, e compilar o tfjs-node do zero exige toolchain C++
# completo — mais lento de buildar e mais frágil. bookworm-slim é o equilíbrio
# entre "imagem pequena" e "glibc disponível".
FROM node:20-bookworm-slim AS base
WORKDIR /app

# --- Stage 1: instala dependências e compila TypeScript -----------------------
# Copiamos o monorepo inteiro ANTES de `npm ci` (não só os manifestos): o
# `postinstall` da raiz roda `npm run build -w shared` automaticamente ao final
# do `npm ci`, e isso exige que `shared/src` já exista nesse ponto. `npm ci`
# também precisa rodar os postinstall *nativos* de dependências como
# `@tensorflow/tfjs-node` (que baixa o binário pré-compilado do addon C++) — por
# isso não usamos `--ignore-scripts` aqui. O trade-off é abrir mão de um cache de
# camada separado só para `node_modules`: qualquer mudança de código-fonte
# invalida essa camada e reinstala tudo. Para o tamanho deste projeto, isso é
# preferível a um Dockerfile mais complexo só para economizar alguns segundos de
# rebuild.
FROM base AS build
COPY package.json package-lock.json* ./
COPY shared ./shared
COPY backend ./backend
RUN npm ci
RUN npm run build -w backend

# --- Stage 2: imagem final, só com o necessário para rodar --------------------
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/shared/dist ./shared/dist
COPY --from=build /app/shared/package.json ./shared/package.json
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/package.json ./backend/package.json
COPY --from=build /app/backend/src/db/migrations ./backend/dist/db/migrations

EXPOSE 3001
CMD ["node", "backend/dist/server.js"]
