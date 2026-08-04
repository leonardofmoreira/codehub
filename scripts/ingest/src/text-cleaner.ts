import { convert } from "html-to-text";

/**
 * O campo `Body` do dataset do Stack Overflow vem em HTML (o mesmo HTML renderizado
 * no site: `<p>`, `<code>`, `<pre>`, links, etc). Embedar HTML bruto é ruim por dois
 * motivos: (1) tags e atributos são "ruído" que não carrega significado semântico,
 * diluindo o embedding; (2) o texto exibido nos cards de fonte do frontend ficaria
 * poluído com marcação.
 *
 * `html-to-text` (em vez de um regex `replace(/<[^>]+>/g, '')` manual) foi escolhido
 * porque um regex ingênuo quebra em casos comuns desse dataset: `<code>` inline vira
 * texto colado sem espaço, `<pre>` com blocos de código perde quebras de linha, e
 * entidades HTML (`&amp;`, `&lt;`) não são decodificadas. A biblioteca lida com
 * blocos, listas e entidades corretamente, preservando estrutura legível.
 */
const MAX_RAW_LENGTH = 20_000; // limite defensivo contra outliers (ex: dump de log gigante numa resposta)

export function cleanHtmlBody(html: string): string {
  const text = convert(html, {
    wordwrap: false,
    selectors: [
      { selector: "a", options: { ignoreHref: true } }, // mantém o texto do link, descarta a URL
      { selector: "img", format: "skip" },
    ],
  });

  const normalized = text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return normalized.length > MAX_RAW_LENGTH ? normalized.slice(0, MAX_RAW_LENGTH) : normalized;
}

/** Parseia o formato de tags do dataset (`"<javascript><jquery>"`) para um array. */
export function parseTags(rawTags: string | undefined): string[] {
  if (!rawTags) return [];
  const matches = rawTags.match(/<([^>]+)>/g);
  if (matches) {
    return matches.map((tag) => tag.slice(1, -1));
  }
  // Alguns dumps do dataset já vêm com tags separadas por espaço ou vírgula.
  return rawTags
    .split(/[\s,]+/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}
