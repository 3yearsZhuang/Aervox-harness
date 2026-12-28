/**
 * 按 Qwen-Agent Memory / HybridSearch 的检索流程独立实现。
 * 输入由调用方完成解析与准入。来源标识仅用于去重，不解析路径或 URL。
 */
export interface MemoryDocument {
  readonly id: string;
  readonly content: string;
}

export interface DocumentMemoryInput {
  readonly query: string;
  /** Optional keywords from the caller, e.g. a translation of the query. */
  readonly keywords?: readonly string[];
  readonly systemDocuments?: readonly MemoryDocument[];
  readonly sessionDocuments?: readonly MemoryDocument[];
}

const TOTAL = 4_000;
const PER_DOCUMENT = 1_000;
const PAGE = 240;
const MAX_SCAN = 128 * 1024;
const GAP = "\n…\n";
const segmenter = new Intl.Segmenter("zh", { granularity: "word" });
const stopWords = new Set(["的", "了", "是", "吗", "什么", "如何", "总结", "文档", "the", "a", "is", "of", "summarize"]);

function prefix(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const last = text.charCodeAt(limit - 1);
  return text.slice(0, last >= 0xd800 && last <= 0xdbff ? limit - 1 : limit);
}

function* words(text: string) {
  for (const { segment, isWordLike } of segmenter.segment(text.normalize("NFKC").toLowerCase())) {
    if (isWordLike && !stopWords.has(segment)) yield segment;
  }
}

interface Page {
  id: string;
  offset: number;
  text: string;
  length: number;
  counts: Map<string, number>;
}

function pagesFor({ id, content }: MemoryDocument, terms: Set<string>): Page[] {
  const pages: Page[] = [];
  for (let offset = 0; offset < content.length;) {
    let text = prefix(content.slice(offset, offset + PAGE + 1), PAGE);
    if (offset + text.length < content.length) {
      const boundary = text.search(/[。！？.!?\s][^。！？.!?\s]*$/u);
      if (boundary >= PAGE / 2) text = text.slice(0, boundary + 1);
    }
    const counts = new Map<string, number>();
    let length = 0;
    for (const word of words(text)) {
      length++;
      if (terms.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
    }
    pages.push({ id, offset, text, counts, length });
    offset += text.length;
  }
  return pages;
}

/** BM25 with positive IDF so a term in most pages still ranks in a small collection. */
function rankPages(pages: Page[], single: boolean): Page[] {
  const frequency = new Map<string, number>();
  let totalLength = 0;
  for (const page of pages) {
    totalLength += page.length;
    for (const term of page.counts.keys()) frequency.set(term, (frequency.get(term) ?? 0) + 1);
  }
  if (!frequency.size) return [];
  const average = totalLength / pages.length;
  const ranked = pages.map((page, index) => {
    // For a single source the first two pages together cost less than half its budget.
    if (single && index < 2) return { page, score: Number.MAX_VALUE };
    const normalization = 1.5 * (0.25 + 0.75 * page.length / average);
    let score = 0;
    for (const [term, count] of page.counts) {
      const idf = Math.log((pages.length + 1) / ((frequency.get(term) ?? 0) + 0.5));
      score += idf * count * 2.5 / (count + normalization);
    }
    return { page, score };
  });
  return ranked.sort((a, b) => b.score - a.score).map(item => item.page);
}

/** Select by relevance, then restore source order and distinguish nonadjacent passages. */
function collect(documents: MemoryDocument[], ranked: Page[]): MemoryDocument[] {
  let remaining = TOTAL;
  const selections = new Map<string, { remaining: number; pages: Page[] }>();
  for (const page of ranked) {
    if (remaining <= 0) break;
    const selected = selections.get(page.id) ?? { remaining: PER_DOCUMENT, pages: [] };
    const available = Math.min(remaining, selected.remaining);
    const adjacent = selected.pages.some(other =>
      other.offset + other.text.length === page.offset ||
      (page.text.length <= available && page.offset + page.text.length === other.offset));
    const separator = selected.pages.length && !adjacent ? GAP.length : 0;
    const limit = available - separator;
    if (limit <= 0) continue;
    const text = prefix(page.text, limit);
    if (!text) continue;
    selected.pages.push({ ...page, text });
    selected.remaining -= text.length + separator;
    remaining -= text.length + separator;
    selections.set(page.id, selected);
  }
  const result: MemoryDocument[] = [];
  for (const { id } of documents) {
    const selected = selections.get(id);
    if (!selected) continue;
    let content = "";
    let end = 0;
    for (const page of selected.pages.sort((a, b) => a.offset - b.offset)) {
      if (content && page.offset !== end) content += GAP;
      content += page.text;
      end = page.offset + page.text.length;
    }
    result.push({ id, content });
  }
  return result;
}

export function retrieveDocumentMemory({
  query, keywords = [], systemDocuments = [], sessionDocuments = [],
}: DocumentMemoryInput): MemoryDocument[] {
  const sources = new Map<string, MemoryDocument>();
  for (const document of [...systemDocuments, ...sessionDocuments]) {
    if (sources.has(document.id)) continue;
    const content = prefix(document.content, MAX_SCAN);
    if (content.trim()) sources.set(document.id, { id: document.id, content });
  }
  const documents = [...sources.values()];
  if (documents.every(doc => doc.content.length <= PER_DOCUMENT)
    && documents.reduce((sum, doc) => sum + doc.content.length, 0) <= TOTAL) return documents;

  const terms = new Set(words(prefix(query, 2_048)));
  for (const keyword of keywords.slice(0, 32)) {
    for (const word of words(prefix(keyword, 128))) terms.add(word);
  }
  if (terms.size) {
    const pages = documents.flatMap(doc => pagesFor(doc, terms));
    const ranked = rankPages(pages, documents.length === 1);
    if (ranked.length) return collect(documents, ranked);
  }
  const share = Math.min(PER_DOCUMENT, Math.floor(TOTAL / documents.length));
  return documents.map(({ id, content }) => ({ id, content: prefix(content, share) })).filter(doc => doc.content);
}
