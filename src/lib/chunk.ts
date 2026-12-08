export interface SpeechChunk {
  id: number;
  text: string;
  start: number;
  end: number;
}

interface Segment {
  text: string;
  start: number;
  end: number;
}

function splitSentences(input: string): Segment[] {
  const result: Segment[] = [];
  let start = 0;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (!'.!?…'.includes(character)) continue;

    const previous = input[index - 1] ?? '';
    const next = input[index + 1] ?? '';
    if (character === '.' && /\d/.test(previous) && /\d/.test(next)) continue;

    let end = index + 1;
    while (end < input.length && /["'”’)\]]/.test(input[end])) end += 1;
    if (end < input.length && !/\s/.test(input[end])) continue;

    const text = input.slice(start, end).trim();
    if (text) result.push({ text, start, end });
    start = end;
    index = end - 1;
  }

  const rest = input.slice(start).trim();
  if (rest) result.push({ text: rest, start, end: input.length });
  return result;
}

function splitLong(segment: Segment, maxLength: number): Segment[] {
  const pieces: Segment[] = [];
  let remaining = segment;

  while (remaining.text.length > maxLength) {
    const window = remaining.text.slice(0, maxLength);
    const preferredBreaks = [', ', '; ', ': ', ' — ', ' - '];
    let cut = -1;
    for (const marker of preferredBreaks) {
      cut = Math.max(cut, window.lastIndexOf(marker));
    }
    if (cut < Math.floor(maxLength * 0.45)) cut = window.lastIndexOf(' ');
    if (cut <= 0) cut = maxLength;

    const text = remaining.text.slice(0, cut + 1).trim();
    if (!text) break;
    pieces.push({
      text,
      start: remaining.start,
      end: remaining.start + cut + 1,
    });
    remaining = {
      text: remaining.text.slice(cut + 1).trimStart(),
      start: remaining.start + cut + 1,
      end: remaining.end,
    };
  }

  if (remaining.text) pieces.push(remaining);
  return pieces;
}

/**
 * Split cleaned text into utterance-sized pieces. Short sentences are merged
 * so the voice keeps its rhythm; overlong sentences are broken at natural
 * pauses. The 130 character ceiling matters: several browser voices go silent
 * after roughly 15 seconds on a single utterance, which can swallow the rest
 * of a paragraph. Short pieces keep every sentence audible.
 */
export function chunkForSpeech(text: string, maxLength = 130): SpeechChunk[] {
  if (!text.trim()) return [];

  const paragraphs: Segment[] = [];
  const paragraphPattern = /[^\n]+/g;
  let match: RegExpExecArray | null;
  while ((match = paragraphPattern.exec(text)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const leading = raw.length - raw.trimStart().length;
    paragraphs.push({
      text: trimmed,
      start: match.index + leading,
      end: match.index + leading + trimmed.length,
    });
  }

  const chunks: SpeechChunk[] = [];

  for (const paragraph of paragraphs) {
    const sentences = splitSentences(paragraph.text).map((sentence) => ({
      text: sentence.text,
      start: paragraph.start + sentence.start,
      end: paragraph.start + sentence.end,
    }));

    let pending: Segment | null = null;
    const flush = () => {
      if (!pending) return;
      for (const piece of splitLong(pending, maxLength)) {
        chunks.push({ id: chunks.length, ...piece });
      }
      pending = null;
    };

    for (const sentence of sentences) {
      if (!pending) {
        pending = { ...sentence };
        continue;
      }
      const combined: string = `${pending.text} ${sentence.text}`;
      if (combined.length <= maxLength) {
        pending = {
          text: combined,
          start: pending.start,
          end: sentence.end,
        };
      } else {
        flush();
        pending = { ...sentence };
      }
    }
    flush();
  }

  return chunks;
}

export function countWords(text: string): number {
  const matches = text.match(/[\p{L}\p{N}]+/gu);
  return matches?.length ?? 0;
}

export function estimateSeconds(wordCount: number, rate: number): number {
  const wordsPerMinute = 165 * Math.max(0.5, Math.min(2, rate));
  return Math.round((wordCount / wordsPerMinute) * 60);
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
