# CodeHub

![CodeHub — system blueprint: pipeline de ingestão e fluxo RAG](docs/codehub-blueprint.png)

Assistente de busca semântica e chat (estilo RAG — *Retrieval-Augmented Generation*) sobre boas práticas de programação. Os embeddings são gerados 100% localmente com **TensorFlow.js** (Universal Sentence Encoder) e armazenados/buscados em **PostgreSQL + pgvector**; a resposta em linguagem natural é gerada pela **API da Anthropic (Claude)**, sempre embasada nos trechos mais relevantes recuperados da base.

Projeto construído como material de estudo (embeddings, busca vetorial, RAG) e como base de uma publicação técnica — por isso o código prioriza clareza didática nas partes de ML/vetores tanto quanto padrões de produção (camadas, tipagem, tratamento de erro).

## Sumário

- [Demonstração](#demonstração)
- [Arquitetura](#arquitetura)
- [Stack e por quê](#stack-e-por-quê)
- [Como rodar localmente](#como-rodar-localmente)
- [Ingestão do dataset](#ingestão-do-dataset)
- [Endpoints da API](#endpoints-da-api)
- [Decisões técnicas e trade-offs](#decisões-técnicas-e-trade-offs)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Créditos e licença](#créditos-e-licença)

## Demonstração

Capturas reais rodando contra o dataset completo (15k posts HQ, 27.7k chunks) ingerido do Kaggle — sem dados forjados.

**Chat com fontes citadas e score de similaridade** (modo demo, sem chave da Anthropic — ver [Modo demo](#modo-demo-sem-chave-da-anthropic)):

![Chat vazio, com sugestões de pergunta em inglês e aviso sobre o idioma do modelo](docs/screenshots/chat-empty.png)

![Resposta do chat com 5 fontes reais do Stack Overflow, cada uma com badge de % de relevância](docs/screenshots/chat-response.png)

**Busca semântica pura** — ranking 100% determinado pela distância de cosseno, sem LLM no meio:

![Resultados de busca semântica com barra de progresso de similaridade por resultado](docs/screenshots/search-results.png)

**Palavra-chave (ILIKE) vs. semântica, lado a lado** — a busca por palavra-chave não encontra nada para uma pergunta parafraseada; a semântica encontra o post certo:

![Comparação lado a lado: ILIKE sem resultados à esquerda, busca semântica com resultado relevante à direita](docs/screenshots/compare-results.png)

## Arquitetura

### Visão geral do sistema

```mermaid
flowchart LR
    subgraph Client["Frontend — React 18 + Vite + Tailwind"]
        Chat["Tela de Chat\n/"]
        Search["Busca semântica\n/search"]
        Compare["Comparação\n/compare"]
    end

    subgraph Shared["@codehub/shared"]
        DTOs["DTOs de request/response\n(contrato único, importado\npelos dois lados)"]
    end

    subgraph API["Backend — Express + TypeScript (Docker)"]
        Ctrl["Controllers\n(valida body com zod)"]
        Svc["Services\nchat.service / search.service"]
        Emb["EmbeddingService\nTensorFlow.js + USE\n(singleton, 512-d)"]
        Factory["LLMProvider factory\n(LLM_PROVIDER env)"]
        AnthropicP["AnthropicLLMProvider"]
        MockP["MockLLMProvider\n(modo demo, sem API key)"]
        Repo["KnowledgeChunkRepository\nSQL parametrizado"]
    end

    Anthropic[("API Anthropic\n(Claude)")]
    DB[("PostgreSQL 16 + pgvector\nknowledge_chunks\nVECTOR(512), índice ivfflat")]

    subgraph Ingest["scripts/ingest — CLI standalone (não roda com o backend)"]
        CSV["CSV Kaggle\n(Stack Overflow)"]
        Filter["Filtro de qualidade\nY=HQ / Score"]
        Clean["html-to-text\n+ normalização"]
        ChunkStep["Chunking\nsliding window + overlap"]
        IngestEmb["Embeddings em lote\ntítulo + conteúdo"]
        Reindex["REINDEX ivfflat"]
    end

    Client -.->|tipos compartilhados| DTOs
    API -.->|tipos compartilhados| DTOs

    Chat -->|POST /api/chat| Ctrl
    Search -->|POST /api/search| Ctrl
    Compare -->|POST /api/search/compare| Ctrl

    Ctrl --> Svc
    Svc --> Emb
    Svc --> Repo
    Svc --> Factory
    Factory -->|LLM_PROVIDER=anthropic| AnthropicP
    Factory -->|LLM_PROVIDER=mock| MockP
    AnthropicP -->|prompt + contexto\ncom retry/backoff| Anthropic
    Repo -->|"embedding <=> $1\n(distância de cosseno)"| DB

    CSV --> Filter --> Clean --> ChunkStep --> IngestEmb -->|INSERT em lote| DB
    IngestEmb --> Reindex -.->|corrige clusters\nivfflat degenerados| DB
```

### Sequência do RAG (`POST /api/chat`)

```mermaid
sequenceDiagram
    autonumber
    participant FE as Frontend (ChatPage)
    participant API as Controller + ChatService
    participant Emb as EmbeddingService (USE)
    participant DB as Postgres/pgvector
    participant LLM as LLMProvider

    FE->>API: POST /api/chat { message, history }
    API->>API: valida body (zod)
    API->>Emb: embed(message)
    Emb-->>API: vetor 512-d
    API->>DB: SELECT ... ORDER BY embedding <=> $1 LIMIT top_k
    DB-->>API: chunks mais similares + distância
    API->>API: distância → similaridade (1 - distância)
    API->>LLM: generateAnswer({ question, history, context })
    Note over LLM: AnthropicLLMProvider chama a API real<br/>com retry/backoff (429, 5xx)<br/>— ou MockLLMProvider monta uma<br/>resposta local, sem rede
    LLM-->>API: texto da resposta
    API-->>FE: { answer, sources[] } com score de similaridade
    FE->>FE: renderiza bolha de resposta + cards de fonte
```

**Fluxo do RAG (`POST /api/chat`), em prosa:**

1. **Retrieve** — a pergunta do usuário é transformada em um vetor de 512 dimensões (mesmo modelo usado na ingestão) e comparada por similaridade de cosseno contra todos os chunks da base (`embedding <=> $1` do pgvector).
2. **Augment** — os `SEMANTIC_SEARCH_TOP_K` chunks mais próximos viram o contexto de um prompt de sistema, instruindo o modelo a responder com base neles.
3. **Generate** — a Anthropic (ou o `MockLLMProvider` em modo demo) gera a resposta final; as mesmas fontes usadas como contexto voltam na resposta da API para exibição/citação no frontend.

## Stack e por quê

| Camada | Escolha | Por quê |
|---|---|---|
| Embeddings | TensorFlow.js + Universal Sentence Encoder | Roda em processo, sem depender de uma API paga de embeddings de terceiros; permite estudar o pipeline de ponta a ponta. Dimensão de saída: 512. |
| Banco/busca vetorial | PostgreSQL 16 + pgvector, índice `ivfflat` | Um único banco para dados relacionais e vetoriais — sem operar um banco vetorial dedicado à parte para um projeto deste porte. |
| Acesso a dados | `pg` (node-postgres) direto, SQL parametrizado | Escolha deliberada em vez de um ORM: o objetivo do projeto é deixar visível exatamente como o pgvector é usado (`embedding <=> $1::vector`), não escondê-lo atrás de um `.findMany()` genérico. |
| LLM | Anthropic (Claude) via `@anthropic-ai/sdk`, atrás de uma interface `LLMProvider` | Desacoplado por Dependency Inversion: trocar de provedor no futuro é escrever uma nova classe + trocar uma linha em `llm-provider.factory.ts`, sem tocar no resto do backend. |
| Backend | Node.js + Express + TypeScript | Simplicidade e controle explícito sobre middlewares/erros, adequado ao propósito didático. |
| Frontend | React 18 + Vite + TypeScript + TailwindCSS | Build rápido, tipagem ponta a ponta via pacote `shared`, Tailwind para uma identidade visual própria sem CSS solto. |
| Orquestração local | `docker-compose` (Postgres + backend) | Um único comando sobe banco e API; o frontend roda via Vite dev server local para manter hot-reload rápido durante o desenvolvimento. |

## Como rodar localmente

### Pré-requisitos

- Node.js ≥ 20
- Docker + Docker Compose
- Uma chave de API da Anthropic ([console.anthropic.com](https://console.anthropic.com/))

### 1. Configurar variáveis de ambiente

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env
```

Edite `.env` na raiz e preencha `ANTHROPIC_API_KEY` com sua chave.

### 2. Subir Postgres + backend

```bash
docker-compose up --build
```

Isso sobe o Postgres com pgvector já habilitado (schema aplicado automaticamente no primeiro boot via `docker-entrypoint-initdb.d`) e o backend compilado, escutando em `http://localhost:3001`. Confirme com:

```bash
curl http://localhost:3001/api/health
```

### Popular a base com dados de exemplo (opcional, mas recomendado antes do dataset real)

Antes de baixar e ingerir o dataset completo do Kaggle, você pode popular a base com um punhado de boas práticas escritas à mão (não são posts reais do Stack Overflow — só existem para testar o pipeline rapidamente):

```bash
npm run seed
```

Isso roda o mesmo pipeline da ingestão real (chunking → embeddings → insert em lote → reindex do índice vetorial), só que com ~12 chunks em vez de milhares — leva poucos segundos. Depois de rodar, tente estas perguntas na tela de chat ou de busca (em **inglês** — o motivo está na seção de decisões técnicas):

- *"how do I stop a user from being charged twice if they click the pay button rapidly?"* (deve encontrar o artigo sobre **idempotência**, mesmo sem a palavra aparecer na pergunta)
- *"my api is slow when I list many records together with their relations"* (deve encontrar o artigo sobre o **problema N+1**)
- *"how does closures cause memory to never be freed in JS?"* (deve encontrar o artigo sobre **vazamento de memória em closures**)
- *"is it safe to rewrite commit history on a branch other people already pulled?"* (deve encontrar o artigo sobre **git rebase vs. merge**)

Na tela de comparação (`/compare`), essas mesmas perguntas mostram bem o contraste: a busca por palavra-chave (`ILIKE`) não encontra nada (o vocabulário da pergunta não aparece literalmente no texto), enquanto a busca semântica encontra o artigo certo com boa similaridade.

### 3. Rodar o frontend

Em outro terminal, fora do Docker (para manter hot-reload rápido):

```bash
npm install
npm run dev:frontend
```

Acesse `http://localhost:5173`.

### Rodando sem Docker (dev end-to-end local)

```bash
npm install                 # instala + builda o pacote shared (postinstall)
npm run migrate              # aplica o schema num Postgres local com pgvector
npm run dev:backend          # backend em modo watch
npm run dev:frontend         # frontend
```

## Ingestão do dataset

A base de conhecimento vem de um dataset público do Kaggle de perguntas e respostas do Stack Overflow (ex: *"60k Stack Overflow Questions with Quality Rating"*, colunas `Id, Title, Body, Tags, Y` — `Y` sendo o rótulo de qualidade `HQ`/`LQ_EDIT`/`LQ_CLOSE`; outras variantes trazem uma coluna `Score` numérica). Baixe o CSV do Kaggle e rode:

```bash
npm run ingest -- --file=/caminho/para/dataset.csv
```

O script **não roda automaticamente** ao subir o backend — é um processo batch, executado sob demanda. Opções disponíveis:

```
--file <path>            caminho do CSV (obrigatório)
--min-score <n>          filtra por Score >= n (se a coluna Score existir)
--quality <label>        filtra pela coluna Y (default: "HQ")
--batch-size <n>         chunks embedados/inseridos por lote (default: 50)
--chunk-size <n>         tamanho máx. de cada chunk em caracteres (default: 800)
--chunk-overlap <n>      overlap entre chunks consecutivos (default: 100)
--limit <n>              processa no máx. N linhas do CSV (útil para testar rápido)
```

Exemplo testando só as primeiras 200 linhas antes de rodar o dataset inteiro:

```bash
npm run ingest -- --file=dataset.csv --limit=200
```

O pipeline, por etapa: **lê o CSV em stream** (não carrega tudo em memória) → **filtra por qualidade** → **limpa o HTML** do campo `Body` (`html-to-text`) → **faz chunking** com sobreposição, respeitando fronteiras de sentença → **gera embeddings em lote** (TensorFlow.js) → **insere em lote** (`INSERT ... VALUES (...), (...), ...`) no Postgres, com log de progresso a cada lote.

### Rodando `ingest`/`seed` sem Node 20 instalado localmente

O `@tensorflow/tfjs-node` exige Node 20 (versões recentes do Node removeram APIs internas que ele ainda usa) e não tem binário nativo oficial para linux/arm64 — então rodar esses scripts direto no host só funciona de forma confiável em Node 20 no seu sistema operacional nativo (funciona nativamente em macOS Apple Silicon, por exemplo). Se seu Node local for incompatível, rode dentro de um container efêmero, sem precisar mudar sua instalação global:

```bash
docker run --rm --platform linux/amd64 \
  -v "$(pwd)":/app \
  -v codehub_node_modules:/app/node_modules \
  -w /app \
  -e DATABASE_URL="postgresql://codehub:codehub@host.docker.internal:5432/codehub" \
  node:20-bookworm-slim \
  bash -c "npm install && npm run seed -w scripts/ingest"
```

Troque `npm run seed -w scripts/ingest` por `npm run ingest -w scripts/ingest -- --file=/app/dataset.csv` (com o CSV dentro do projeto ou montado via `-v` adicional) para a ingestão real. O volume nomeado `codehub_node_modules` evita reusar `node_modules` já instalado pelo seu host (que teria binários nativos da arquitetura errada para rodar dentro do container).

### Perguntas de exemplo depois da ingestão real

Testado contra o dataset "60k Stack Overflow Questions with Quality Rating" completo (~15k posts após o filtro `HQ`). Perguntas curtas e muito genéricas (ex: "how to center a div with CSS") tendem a espalhar a similaridade por dezenas de posts quase empatados — o Universal Sentence Encoder é um modelo relativamente antigo (2018) e mostra suas limitações num corpus grande e heterogêneo. Estas produzem um top-1 claramente destacado:

- *"Why does npm install fail with a permission denied error?"*
- *"Why doesn't Docker's build cache detect my file changes?"*
- *"Why does my React component keep re-rendering?"* (bom exemplo também pra tela `/compare`: a busca por palavra-chave não encontra nada, a semântica acha "Why is my React component is rendering twice?" com boa similaridade)

## Modo demo (sem chave da Anthropic)

`LLM_PROVIDER=mock` no `.env` (default no `.env.example`) faz o `/api/chat` rodar a busca vetorial de verdade e montar uma resposta a partir das fontes recuperadas, sem chamar a API da Anthropic — dá pra usar a tela de chat inteira, com citação de fontes e score de similaridade reais, antes de ter uma chave. Troque para `LLM_PROVIDER=anthropic` (e preencha `ANTHROPIC_API_KEY`) para respostas geradas de verdade pelo Claude. A troca é só essa variável — é o `LLMProvider` (`backend/src/services/llm/`) fazendo seu trabalho: o resto do backend não sabe nem se importa qual dos dois está por trás.

## Endpoints da API

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/api/chat` | Busca vetorial + geração via LLM. Body: `{ message, history? }`. Retorna `{ answer, sources }`. |
| `POST` | `/api/search` | Busca semântica pura, sem LLM. Body: `{ query, limit? }`. Retorna resultados ranqueados por similaridade. |
| `POST` | `/api/search/compare` | Roda `ILIKE` e busca vetorial em paralelo para o mesmo termo, lado a lado. |
| `GET` | `/api/health` | Healthcheck (usado pelo `docker-compose`). |

## Decisões técnicas e trade-offs

- **Monorepo com npm workspaces** (`shared`, `backend`, `frontend`, `scripts/ingest`). O pacote `shared` contém só tipos TypeScript puros (contratos de request/response), importados tanto pelo backend quanto pelo frontend — uma mudança de contrato quebra o build no lado que não foi atualizado, em vez de divergir silenciosamente.
- **`scripts/ingest` não depende do backend.** É um job batch standalone, que roda sob demanda e não faz parte do lifecycle da API. Isso significa duplicar ~40 linhas (wrapper do modelo TensorFlow.js/USE) e ~15 linhas (client `pg` + insert em lote) — trade-off deliberado: evita acoplar um script de execução esporádica ao deploy contínuo do servidor, ao custo de uma pequena duplicação fácil de manter sincronizada (o "contrato" texto→vetor é estável).
- **Similaridade a partir da distância do pgvector.** O operador `<=>` do pgvector retorna *distância* de cosseno (`1 - similaridade`). A conversão para `similaridade = 1 - distância` acontece na camada de serviço/repositório, nunca no frontend — o frontend só recebe um número em `[0, 1]` pronto para virar badge/barra de progresso.
- **"100% local" com uma nuance importante.** O *cálculo* de cada embedding é feito localmente via tensor math (TensorFlow.js + bindings nativos, `@tensorflow/tfjs-node`) — nenhuma API externa é chamada por requisição. Os *pesos* do modelo Universal Sentence Encoder são baixados do TF-Hub uma única vez, na primeira inicialização (e ficam em cache local depois). Isso é documentado abertamente para não esconder essa etapa do pipeline.
- **Chunking com overlap.** Textos longos são divididos em pedaços de até `--chunk-size` caracteres (default 800) com sobreposição de `--chunk-overlap` (default 100), respeitando fronteiras de sentença quando possível. Dois motivos: (1) embedar um post inteiro produz um vetor "médio" que dilui subtemas específicos, prejudicando a precisão da busca; (2) chunks menores dão ao LLM um contexto mais focado no RAG, em vez do post inteiro.
- **Índice `ivfflat` (ANN, não busca exata).** Para o volume desta demo (milhares de linhas), uma busca exata já seria rápida; o índice `ivfflat` existe para demonstrar o padrão usado em escala (o Postgres varre só os clusters mais próximos do vetor de consulta, não a tabela inteira). `lists = 100` é um ponto de partida (regra prática: `lists ≈ linhas / 1000`), ajustável conforme o tamanho real do dataset.
- **Pegadinha real do `ivfflat` em tabela vazia (encontrada rodando este projeto, não só teoria).** A migration cria o índice antes de qualquer ingestão — nesse momento a tabela está vazia, e o k-means que o `ivfflat` usa para formar clusters não tem vetores para agrupar. O índice fica com clusters degenerados e, depois de inserir dados, buscas por similaridade passam a retornar resultados **incompletos silenciosamente** (menos vizinhos do que deveriam, sem nenhum erro — o Postgres só avisa com um `NOTICE` se você reconstruir o índice manualmente). Por isso `scripts/ingest` roda um `REINDEX INDEX knowledge_chunks_embedding_idx` automaticamente ao final de cada carga (`reindexEmbeddingIndex` em `scripts/ingest/src/db.ts`) — sem isso, a API responde normalmente (200 OK) com resultados de busca errados, o pior tipo de bug porque não quebra nada visivelmente.
- **O embedding é gerado a partir de `título + corpo`, não só do corpo.** Descoberta rodando a ingestão contra o dataset real: boa parte das respostas do Stack Overflow é majoritariamente código (imports, declarações de variável, trechos de stack trace), e o Universal Sentence Encoder foi treinado em linguagem natural — um chunk dominado por código carrega pouco sinal semântico útil. Verificado na prática: buscar pelo título exato de um post ("Kotlin Android Extensions giving Layout Null Pointer") não trazia esse post nem entre os 50 primeiros resultados quando só o corpo era embedado; prefixando o título ao texto usado para gerar o embedding (`scripts/ingest/src/ingest.ts`, `rowToPendingChunks`), o mesmo post passou a aparecer em 1º lugar. O `content` armazenado e exibido continua sendo só o corpo — o título entra apenas no texto usado para calcular o vetor, não duplicado visualmente no snippet.
- **O modelo de embeddings é essencialmente monolíngue (inglês).** `@tensorflow-models/universal-sentence-encoder` (a variante usada aqui, não a `-multilingual`) foi treinado majoritariamente em inglês. Testado na prática ao popular a base com `npm run seed`: o mesmo conteúdo escrito em português produzia scores de similaridade artificialmente parecidos entre si (~85% para qualquer resultado, sem discriminar o certo do errado) — sintoma clássico de embedding de baixa qualidade fora da distribuição do modelo. Como o dataset real de origem (Stack Overflow) também é em inglês, os dados de seed foram escritos em inglês de propósito, para o comportamento em teste bater com o comportamento em produção. Se um dia fizer sentido suportar português nativamente, a troca seria pelo modelo `-multilingual` do USE (mesma API, dimensão de saída diferente — exigiria migrar a coluna `VECTOR(512)`).
- **Retry com backoff exponencial no LLM.** Chamadas à Anthropic passam por `withRetry` (`backend/src/utils/retry.ts`): retry em `429` (rate limit) e `5xx`, com backoff exponencial + jitter — evita martelar um provedor já sob rate limit ou instável.
- **Logs estruturados (`pino`)** em vez de `console.log` solto — necessário para qualquer pipeline real de observabilidade (parsing por nível/campo em produção).
- **Sem `any` não justificado.** Tipos são inferidos ou declarados explicitamente ponta a ponta; os poucos pontos de fronteira com dados não tipados (linhas de CSV, body de requisição) passam por validação (`zod`) antes de entrar no resto do sistema tipado.

## Estrutura de pastas

```
CodeHub/
├── shared/            # @codehub/shared — DTOs TypeScript compartilhados
├── backend/            # API Express (controllers, services, repositories, LLM provider)
├── frontend/            # React + Vite + Tailwind
├── scripts/ingest/    # CLI de ingestão do dataset (standalone)
├── docker-compose.yml   # Postgres (pgvector) + backend
└── .env.example
```

## Créditos e licença

- **Código deste repositório**: licença MIT (ver seção `license` do `package.json`).
- **Dataset de origem**: [60k Stack Overflow Questions with Quality Rating](https://www.kaggle.com/datasets/imoore/60k-stack-overflow-questions-with-quality-rate) (Kaggle), construído a partir de perguntas reais do Stack Overflow. O campo de licença da própria página do Kaggle informa **"Data files © Original Authors"** — ou seja, **não** é uma licença aberta padrão (CC BY-SA, MIT, etc.); os direitos sobre os arquivos deste dataset específico (a curadoria/compilação em CSV) permanecem com os autores originais, sem uma permissão explícita ampla de redistribuição. O uso pedido é citação do artigo:

  > Annamoradnejad, I., Habibi, J., & Fazli, M. (2022). Multi-view approach to suggest moderation actions in community question answering sites. *Information Sciences*, 600, 144–154. https://doi.org/10.1016/j.ins.2022.03.085

  Na prática, isso implica em usar o dataset **apenas como insumo de processamento local** (baixado por você, nunca commitado no repositório — por isso `*.csv` está no `.gitignore`) e não redistribuir o CSV, um dump do banco populado, ou qualquer export em lote do conteúdo ingerido. O conteúdo subjacente (cada pergunta/resposta individual do Stack Overflow) é, separadamente, distribuído pelo Stack Exchange sob **[CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/)** — essa camada permite citar/linkar posts individuais com atribuição (por isso a coluna `source_url`, reconstruída a partir do `Id` do post, aparece em cada fonte citada pelo assistente), mas não sobrepõe a restrição de "© Original Authors" sobre a compilação específica do Kaggle. Se for publicar este repositório publicamente, mantenha o dataset fora do controle de versão e deixe a ingestão como um passo manual de quem for rodar o projeto (já é como está documentado aqui).
- **Universal Sentence Encoder**: modelo publicado pelo Google no TensorFlow Hub, usado aqui via `@tensorflow-models/universal-sentence-encoder`.
