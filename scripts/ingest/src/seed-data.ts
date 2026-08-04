export interface SeedEntry {
  title: string;
  content: string;
  tags: string[];
}

/**
 * Conjunto pequeno e curado de boas práticas de programação, escrito à mão (não
 * são posts reais do Stack Overflow) — existe só para popular a base rapidamente
 * e testar o pipeline de busca/chat antes de rodar a ingestão do dataset real do
 * Kaggle. Por não serem posts reais, essas linhas não recebem `source_url` (ver
 * `seed.ts`) — expor um link fabricado como se fosse uma fonte real seria enganoso.
 *
 * Escrito em INGLÊS de propósito, mesmo o projeto sendo documentado em português:
 * o `@tensorflow-models/universal-sentence-encoder` usado aqui foi treinado
 * majoritariamente em inglês (existe uma variante multilíngue do USE, mas não é
 * a usada neste projeto). Testado na prática: o mesmo conteúdo escrito em
 * português produzia scores de similaridade artificialmente próximos entre si
 * (~85% para tudo, sem discriminar o resultado certo) — sinal de embedding de
 * baixa qualidade fora do idioma do modelo. Como o dataset real de origem
 * (Stack Overflow) também é em inglês, isso é consistente com o pipeline de
 * produção, não uma limitação só do seed.
 */
export const seedEntries: SeedEntry[] = [
  {
    title: "How to avoid memory leaks in JavaScript closures",
    content:
      "A closure keeps alive any variable from its outer scope that it references, even after that outer scope has 'finished'. " +
      "The classic leak happens when a closure holds a reference to a DOM element (or some large object) and gets attached to " +
      "an event listener that is never removed — the element can never be garbage collected because the closure still points " +
      "to it. To avoid this: remove event listeners during cleanup (componentWillUnmount, a useEffect cleanup function), avoid " +
      "capturing large objects in long-lived closures, and prefer WeakMap/WeakRef when a reference by itself shouldn't keep an " +
      "object alive.",
    tags: ["javascript", "closures", "memory-leaks"],
  },
  {
    title: "Difference between optimistic and pessimistic locking in databases",
    content:
      "Pessimistic locking acquires a lock on a row as soon as it's read, blocking other transactions until commit or " +
      "rollback — safe under heavy contention, but it reduces concurrency and can cause deadlocks. Optimistic locking doesn't " +
      "lock anything on read: it uses a version column (or timestamp), and on save it checks whether the version is still the " +
      "same; if another transaction changed the row in between, the commit fails and the application decides whether to retry. " +
      "Optimistic locking scales better when conflicts are rare; pessimistic locking is more predictable when the same row is " +
      "contended frequently.",
    tags: ["database", "concurrency", "transactions"],
  },
  {
    title: "How to structure error handling in a REST API",
    content:
      "A common production pattern combines a central error-handling middleware with a small hierarchy of domain error classes " +
      "(e.g. ValidationError, NotFoundError, ExternalServiceError). Every layer throws a typed error; the central middleware " +
      "decides the HTTP status and the message exposed to the client based on the error type, never leaking a stack trace or " +
      "internal details for unexpected errors. This keeps business logic decoupled from HTTP concerns and avoids repeating " +
      "try/catch blocks in every route handler.",
    tags: ["api", "error-handling", "backend"],
  },
  {
    title: "Why doesn't a B-tree index speed up a LIKE '%term%' query?",
    content:
      "A B-tree index keeps keys sorted in a balanced tree, enabling binary search — great for equality and range lookups on " +
      "indexed columns. The problem with a leading wildcard (LIKE '%term') is that there's no fixed prefix to start the search " +
      "from in the tree: the database has no starting point to descend from, so it ends up scanning the whole table even with " +
      "the index present. For that case, full text search indexes or trigram indexes (the pg_trgm extension in Postgres, " +
      "combined with a GIN index) solve the problem, because they index substrings, not just the full column value.",
    tags: ["sql", "postgresql", "indexing"],
  },
  {
    title: "What is the N+1 query problem and how do you avoid it",
    content:
      "The N+1 problem happens when you fetch a list of N records and then, for each one, fire a separate query to load a " +
      "relationship (e.g. fetching N blog posts and then, for each post, a separate query for its author) — resulting in N+1 " +
      "queries instead of 1 or 2. The root cause is usually ORM lazy loading used carelessly inside a loop. The fix is eager " +
      "loading: ask the ORM to fetch the relationship up front (a JOIN, or a single batched query filtering by all the IDs at " +
      "once), reducing the number of database round-trips from N+1 to a constant number.",
    tags: ["orm", "database", "performance"],
  },
  {
    title: "How idempotency in APIs works and why it matters",
    content:
      "An operation is idempotent when running it multiple times produces the same result as running it once. GET, PUT and " +
      "DELETE are idempotent by definition in REST; POST is not. This matters whenever a client might resend the same request " +
      "(a network timeout, an automatic retry) — without idempotency, double-clicking a 'pay' button could charge the customer " +
      "twice. The common solution is an idempotency key: the client generates a unique identifier per operation, sends it in a " +
      "header, and the server stores the result of the first execution tied to that key, returning the same result (without " +
      "re-running the side effect) if the same key arrives again.",
    tags: ["api", "distributed-systems", "reliability"],
  },
  {
    title: "How to properly handle errors in async/await JavaScript code",
    content:
      "A common mistake is forgetting a try/catch around an await, or forgetting to handle the rejection of a Promise called " +
      "without await — this becomes an 'unhandled promise rejection', which in some Node.js versions can even crash the " +
      "process. Best practices: always wrap awaits that can fail in try/catch (or use a wrapper that captures the rejection and " +
      "forwards it to a central middleware, as is common in Express APIs); avoid mixing .then()/.catch() with await in the same " +
      "block without a reason; and register a global 'unhandledRejection' listener as a safety net, not as your main strategy.",
    tags: ["javascript", "async-await", "error-handling"],
  },
  {
    title: "Git rebase vs merge: when to use each one",
    content:
      "merge creates a new commit joining two branches, preserving history exactly as it happened (including other people's " +
      "commits 'out of order') — it never rewrites anything, so it's safe on shared branches. rebase replays your branch's " +
      "commits on top of the current tip of the target branch, producing linear history, but it rewrites commit hashes — it " +
      "should never be done on a branch other people have already pulled, because it forces everyone to manually resync " +
      "afterward. Rule of thumb: rebase to clean up your own local branch before opening a PR; merge to integrate shared " +
      "branches.",
    tags: ["git", "version-control"],
  },
  {
    title: "How to definitively prevent SQL injection",
    content:
      "SQL injection happens when user input is concatenated directly into a SQL string, letting an attacker inject arbitrary " +
      "SQL. The definitive defense is parameterized queries (prepared statements): the user's value never becomes part of the " +
      "SQL text, it's sent separately to the database driver, which treats it as pure data, never as code — even if the value " +
      "contains quotes or a semicolon. Manually escaping strings is fragile and error-prone; input sanitization doesn't replace " +
      "parameterization, it's only an extra layer. Modern ORMs and drivers like node-postgres already parameterize " +
      "automatically when you use placeholders instead of concatenating strings.",
    tags: ["security", "sql", "sql-injection"],
  },
  {
    title: "Caching strategies: TTL versus active invalidation",
    content:
      "TTL-based caching (time-to-live) expires automatically after a fixed period — simple to implement, but it can serve " +
      "stale data until the TTL runs out, or evict useful cache too early if the TTL is too short. Active invalidation removes " +
      "or updates a cache entry exactly when the underlying data changes (e.g. invalidate the corresponding cache key when a " +
      "record is saved) — more precise, but it requires tracking every way a piece of data can change, which gets complex in " +
      "systems with multiple write paths. In practice, robust systems combine both: TTL as a safety net, active invalidation " +
      "for the most consistency-critical cases.",
    tags: ["caching", "performance", "architecture"],
  },
  {
    title: "What is the testing pyramid and why not rely mostly on end-to-end tests",
    content:
      "The testing pyramid suggests lots of unit tests (fast, isolated, cheap to maintain), a moderate number of integration " +
      "tests (verify how real components interact, like a service and the database), and few end-to-end tests (simulate a real " +
      "user, but are slow, expensive to maintain, and more brittle to UI changes). Relying too heavily on E2E tests (an " +
      "'inverted pyramid') makes the CI pipeline slow and the test suite brittle; relying only on unit tests leaves coverage " +
      "gaps in how the pieces actually integrate. The goal is enough confidence with the least possible execution time.",
    tags: ["testing", "ci-cd", "software-engineering"],
  },
  {
    title: "Why CORS exists and common misconfiguration mistakes",
    content:
      "CORS (Cross-Origin Resource Sharing) exists because, by default, browsers block a page from one domain making requests " +
      "to an API on a different domain (the same-origin policy) — a protection against malicious sites reading data from other " +
      "sites using the user's own credentials. The API server must explicitly allow the origin via the " +
      "Access-Control-Allow-Origin header. A common mistake is setting Access-Control-Allow-Origin to '*' together with " +
      "credentials (cookies/authentication) — browsers block that combination by design, and simply replacing '*' with the " +
      "exact frontend domain fixes it. Another common mistake is forgetting that preflight requests (OPTIONS) also need a " +
      "valid response before the real request is sent.",
    tags: ["cors", "security", "http"],
  },
];
