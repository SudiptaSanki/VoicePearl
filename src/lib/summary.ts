/**
 * On-device summary and notes, extracted from the page itself.
 *
 * There is no AI model here. The summary picks the sentences a frequency and
 * position score already favours — which is why the same page always
 * summarises the same way — and the key terms are the words and pairs the
 * page keeps returning to. Nothing is rewritten and nothing leaves the tab.
 */

export interface PageSummary {
  sentences: string[];
  terms: string[];
}

const STOPWORDS = new Set(
  [
    'a an the and or but if then else when so such no nor not only own same than too very can will just should now',
    'is are was were be been being am do does did have has had having i you he she it we they me him her us them',
    'my your his its our their mine yours ours theirs this that these those there here where why how all any both each few more most other some',
    'in on at to from by with without within into out of off over under between through during before after above below up down about against',
    'as for of per via',
  ]
    .join(' ')
    .split(' ')
    .filter(Boolean),
);

function splitSentences(text: string): string[] {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (!flat) return [];
  const found = flat.match(/[^.!?…]+[.!?…]+["”’)]*(?=\s|$)|[^.!?…]{20,}$/g) ?? [];
  return found.map((sentence) => sentence.trim()).filter((sentence) => sentence.length >= 20);
}

function wordsOf(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}][\p{L}'’-]*/gu) ?? [];
}

function isContentWord(word: string): boolean {
  return word.length >= 3 && !STOPWORDS.has(word);
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / (a.size + b.size - shared);
}

export function keyTerms(text: string, maxTerms = 12): string[] {
  const words = wordsOf(text);
  const unigrams = new Map<string, number>();
  const bigrams = new Map<string, number>();

  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (!isContentWord(word)) continue;
    unigrams.set(word, (unigrams.get(word) ?? 0) + 1);
    const next = words[index + 1];
    if (next && isContentWord(next)) {
      const pair = `${word} ${next}`;
      bigrams.set(pair, (bigrams.get(pair) ?? 0) + 1);
    }
  }

  const candidates: Array<{ term: string; score: number }> = [];
  for (const [term, count] of unigrams) {
    if (count >= 2) candidates.push({ term, score: count });
    // On short pages most topic words occur once; long content words still
    // make reasonable key terms, below everything the page repeats.
    else if (term.length >= 6) candidates.push({ term, score: count * 0.5 });
  }
  for (const [term, count] of bigrams) {
    if (count >= 2) candidates.push({ term, score: count * 2.2 });
  }

  candidates.sort((a, b) => b.score - a.score || a.term.localeCompare(b.term));

  const picked: string[] = [];
  for (const { term } of candidates) {
    if (picked.length >= maxTerms) break;
    const overlaps = picked.some(
      (chosen) => chosen.includes(term) || term.includes(chosen),
    );
    if (!overlaps) picked.push(term);
  }
  return picked;
}

export function summarizePage(text: string, maxSentences = 5): PageSummary {
  const sentences = splitSentences(text);
  const terms = keyTerms(text);
  if (sentences.length <= maxSentences) {
    return { sentences, terms };
  }

  const frequency = new Map<string, number>();
  for (const sentence of sentences) {
    for (const word of wordsOf(sentence)) {
      if (isContentWord(word)) frequency.set(word, (frequency.get(word) ?? 0) + 1);
    }
  }

  const scored = sentences.map((sentence, index) => {
    const words = wordsOf(sentence);
    const content = words.filter(isContentWord);
    const density =
      content.reduce((sum, word) => sum + (frequency.get(word) ?? 0), 0) /
      Math.max(1, content.length);
    const positionBonus = index < 2 ? 1.3 : index === sentences.length - 1 ? 1.08 : 1;
    const lengthFactor = words.length < 8 ? 0.65 : 1;
    return {
      index,
      sentence,
      words: new Set(words),
      score: density * positionBonus * lengthFactor,
    };
  });

  const ranked = [...scored].sort((a, b) => b.score - a.score);
  const chosen: typeof scored = [];
  for (const candidate of ranked) {
    if (chosen.length >= maxSentences) break;
    const tooSimilar = chosen.some((kept) => jaccard(candidate.words, kept.words) > 0.55);
    if (!tooSimilar) chosen.push(candidate);
  }

  const ordered = chosen
    .sort((a, b) => a.index - b.index)
    .map((candidate) => candidate.sentence);
  return { sentences: ordered, terms };
}

export function summaryToText(summary: PageSummary): string {
  const parts: string[] = [];
  if (summary.sentences.length > 0) parts.push(summary.sentences.join(' '));
  if (summary.terms.length > 0) parts.push(`Key terms: ${summary.terms.join(', ')}.`);
  return parts.join('\n\n');
}
