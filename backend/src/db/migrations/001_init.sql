-- Habilita a extensão pgvector no banco atual. A imagem pgvector/pgvector:pg16
-- já traz o binário da extensão instalado; isso só precisa ser "ligado" por database.
CREATE EXTENSION IF NOT EXISTS vector;

-- Tabela principal: cada linha é um *chunk* (pedaço) de uma pergunta/resposta do
-- Stack Overflow, já limpo e pronto para busca. Um post original pode virar vários
-- chunks (ver scripts/ingest/src/chunker.ts) — por isso o embedding vive no nível
-- do chunk, não do post inteiro: embeddings de textos muito longos "diluem" o
-- significado de trechos específicos, prejudicando a precisão da busca.
CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id SERIAL PRIMARY KEY,
  source_title TEXT NOT NULL,
  content TEXT NOT NULL,
  source_url TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  quality_score INTEGER,
  -- 512 = dimensionalidade da saída do Universal Sentence Encoder (modelo
  -- 'tensorflow/tfjs-model/universal-sentence-encoder-lite'). Se o modelo de
  -- embedding mudar, essa dimensão TEM que mudar junto, senão o INSERT falha.
  embedding VECTOR(512),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Índice ivfflat para ANN (Approximate Nearest Neighbor) por similaridade de cosseno.
--
-- Por que "approximate" e não busca exata: com um índice ivfflat, o Postgres agrupa
-- os vetores em `lists` clusters (aqui, 100) e, numa busca, só varre os clusters mais
-- próximos do vetor de consulta — não a tabela inteira. Isso troca uma pequena chance
-- de não retornar o vizinho *matematicamente* mais próximo por uma busca ordens de
-- magnitude mais rápida em tabelas grandes. Para datasets pequenos (poucos milhares
-- de linhas, como nesta demo), uma busca exata (sem índice) já seria rápida o
-- suficiente — o índice aqui existe para demonstrar o padrão que se usaria em escala.
--
-- `lists = 100` é um ponto de partida razoável (regra prática do pgvector: lists ≈
-- linhas / 1000 para tabelas de até ~1M linhas). Ajuste conforme o tamanho real do
-- dataset ingerido. `vector_cosine_ops` diz ao índice para otimizar para o operador
-- `<=>` (distância de cosseno), que é o mesmo usado nas queries de busca.
--
-- PEGADINHA (confirmada na prática ao rodar este projeto): este índice é criado
-- aqui, na migration, quando a tabela ainda está VAZIA — e o `ivfflat` decide seus
-- clusters via k-means NO MOMENTO da criação. Sem dados para agrupar, os clusters
-- ficam degenerados; o próprio Postgres avisa isso com um NOTICE ("ivfflat index
-- created with little data... This will cause low recall") quando você reindexa
-- ou recria o índice sobre poucas linhas. Buscas feitas depois de inserir dados
-- num índice nessas condições retornam resultados incompletos, SEM erro nenhum —
-- por isso `scripts/ingest` roda um `REINDEX` automaticamente ao final de cada
-- ingestão (ver `reindexEmbeddingIndex` em `scripts/ingest/src/db.ts`). Se você
-- popular a tabela por outro caminho que não seja o script de ingestão, lembre-se
-- de rodar `REINDEX INDEX knowledge_chunks_embedding_idx;` manualmente depois.
CREATE INDEX IF NOT EXISTS knowledge_chunks_embedding_idx
  ON knowledge_chunks
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- Índice auxiliar para a busca por palavra-chave (ILIKE) usada no endpoint de
-- comparação. Sem isso, ILIKE '%termo%' sempre faz um full scan (índices B-tree
-- padrão não aceleram padrões com '%' no início) — aceitável para o volume desta
-- demo, mas documentado aqui como o ponto onde se trocaria por um índice GIN
-- (pg_trgm) em produção.
CREATE INDEX IF NOT EXISTS knowledge_chunks_source_title_idx ON knowledge_chunks (source_title);
