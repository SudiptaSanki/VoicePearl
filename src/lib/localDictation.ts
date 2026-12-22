/**
 * On-device dictation with Vosk (Kaldi, Apache-2.0), loaded from a CDN on
 * first use like the OCR and neural-voice engines. The microphone audio is
 * transcribed on this device — nothing is sent to a vendor — and the small
 * English model (about 40 MB, downloaded once and cached afterwards) is
 * streamed word by word; a finished phrase locks in at each pause.
 *
 * Vosk returns bare words with no punctuation. `punctuatePhrase` below adds
 * the deterministic cleanup: sentence capitalisation, terminal periods,
 * question detection from question words, number and common-word fixes, and
 * spoken commands ("new paragraph", "comma", "question mark"). It is rules,
 * not a model — the same speech always produces the same text.
 */

const VOSK_CDN = 'https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js';
const VOSK_MODEL = 'https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-en-us-0.15.tar.gz';

interface VoskRecognizer {
  on(event: 'result', handler: (message: { result: { text: string } }) => void): void;
  on(event: 'partialresult', handler: (message: { result: { partial: string } }) => void): void;
  acceptWaveform(buffer: AudioBuffer): void;
  remove(): void;
}

interface VoskModel {
  KaldiRecognizer: new (sampleRate?: number) => VoskRecognizer;
}

interface VoskGlobal {
  createModel(url: string): Promise<VoskModel>;
}

declare global {
  interface Window {
    Vosk?: VoskGlobal;
  }
}

let voskPromise: Promise<VoskGlobal> | null = null;
let modelPromise: Promise<VoskModel> | null = null;

function loadVosk(onProgress?: (message: string) => void): Promise<VoskGlobal> {
  voskPromise ??= new Promise<VoskGlobal>((resolve, reject) => {
    const existing = window.Vosk;
    if (existing) {
      resolve(existing);
      return;
    }
    onProgress?.('Loading the offline voice engine…');
    const script = document.createElement('script');
    script.src = VOSK_CDN;
    script.async = true;
    script.onload = () => {
      if (window.Vosk) resolve(window.Vosk);
      else reject(new Error('Voice engine did not load.'));
    };
    script.onerror = () => reject(new Error('Voice engine could not be downloaded.'));
    document.head.appendChild(script);
  }).catch((cause) => {
    voskPromise = null;
    throw cause;
  });
  return voskPromise;
}

function loadModel(
  onProgress?: (message: string) => void,
): Promise<VoskModel> {
  modelPromise ??= (async () => {
    const vosk = await loadVosk(onProgress);
    onProgress?.('Downloading the English voice model (once, about 40 MB)…');
    const model = await vosk.createModel(VOSK_MODEL);
    onProgress?.('Voice model ready.');
    return model;
  })().catch((cause) => {
    modelPromise = null;
    throw cause;
  });
  return modelPromise;
}

export interface LocalDictationSession {
  stop(): void;
}

export async function startLocalDictation(options: {
  onFinal: (text: string) => void;
  onInterim: (text: string) => void;
  onProgress?: (message: string) => void;
}): Promise<LocalDictationSession> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
  });

  let context: AudioContext | null = null;
  let node: ScriptProcessorNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let recognizer: VoskRecognizer | null = null;
  let stopped = false;

  const cleanup = () => {
    try {
      node?.disconnect();
      source?.disconnect();
    } catch {
      // Already disconnected.
    }
    recognizer?.remove();
    void context?.close().catch(() => undefined);
    stream.getTracks().forEach((track) => track.stop());
  };

  try {
    const model = await loadModel(options.onProgress);
    if (stopped) throw new Error('cancelled');
    recognizer = new model.KaldiRecognizer(16000);
    recognizer.on('result', (message) => {
      const text = message.result.text.trim();
      if (text) options.onFinal(text);
      options.onInterim('');
    });
    recognizer.on('partialresult', (message) => {
      options.onInterim(message.result.partial.trim());
    });

    const AudioCtor: typeof AudioContext =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    context = new AudioCtor({ sampleRate: 16000 });
    await context.resume();
    source = context.createMediaStreamSource(stream);
    node = context.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = (event) => {
      if (!stopped) recognizer?.acceptWaveform(event.inputBuffer);
    };
    source.connect(node);
    if (context.destination.channelCount > 0) node.connect(context.destination);
  } catch (cause) {
    cleanup();
    throw cause;
  }

  return {
    stop() {
      stopped = true;
      cleanup();
    },
  };
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40,
  fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

function isNumberWord(word: string): boolean {
  return word in NUMBER_WORDS || word === 'hundred' || word === 'thousand';
}

/** "twenty five" → 25, "one hundred five" → 105, plain words pass through. */
function expandNumberPhrase(words: string[]): string {
  const output: string[] = [];
  let index = 0;
  while (index < words.length) {
    const word = words[index].toLowerCase();
    if (!isNumberWord(word)) {
      output.push(words[index]);
      index += 1;
      continue;
    }
    let value = 0;
    let consumed = false;
    while (index < words.length) {
      const current = words[index].toLowerCase();
      if (current === 'hundred') {
        value = (value === 0 ? 1 : value) * 100;
        consumed = true;
        index += 1;
      } else if (current === 'thousand') {
        value = (value === 0 ? 1 : value) * 1000;
        consumed = true;
        index += 1;
      } else if (current in NUMBER_WORDS) {
        value += NUMBER_WORDS[current];
        consumed = true;
        index += 1;
      } else {
        break;
      }
    }
    output.push(consumed ? String(value) : words[index - 1]);
  }
  return output.join(' ');
}

const QUESTION_STARTERS = new Set([
  'what', 'why', 'how', 'when', 'where', 'who', 'whom', 'whose', 'which',
  'can', 'could', 'should', 'would', 'is', 'are', 'was', 'were', 'do', 'does',
  'did', 'will', 'shall', 'may', 'might', 'have', 'has',
]);

function fixWord(word: string): string {
  if (word === 'i') return 'I';
  if (word === "i'm") return "I'm";
  if (/^i'(ll|ve|d|m)$/.test(word)) return `I${word.slice(1)}`;
  return word;
}

/**
 * Turn one finished Vosk phrase (bare lowercase words) into readable text.
 * `startsSentence` says whether the page was at a sentence boundary when the
 * phrase began, so a run of short phrases still reads as proper sentences.
 */
export function punctuatePhrase(raw: string, startsSentence: boolean): string {
  let text = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!text) return '';

  // Spoken editing commands first, while the words are still intact.
  const paragraphBreak = /\bnew paragraph\b/.test(text);
  text = text.replace(/\bnew paragraph\b/g, ' ');

  let endMark: '?' | '!' | '.' = '.';
  if (/\bquestion mark\b/.test(text)) {
    endMark = '?';
    text = text.replace(/\bquestion mark\b/g, ' ');
  }
  if (/\bexclamation (?:mark|point)\b/.test(text)) {
    endMark = '!';
    text = text.replace(/\bexclamation (?:mark|point)\b/g, ' ');
  }
  text = text.replace(/\bcomma\b/g, ',');
  text = text.replace(/\bperiod\b/g, '.');
  text = text.replace(/\s+([,.?!])/g, '$1');
  text = text.replace(/([,.?!])\s*([,.?!])+/g, '$1');
  text = text.replace(/\s+/g, ' ').trim();

  const words = text.split(' ').filter(Boolean);
  if (words.length === 0) {
    return paragraphBreak ? '\n\n' : '';
  }

  const finished = text
    .split(/\bnew line\b/)
    .map((part, index) => {
      const partWords = part.split(' ').filter(Boolean).map(fixWord);
      const body = expandNumberPhrase(partWords);
      if (!body) return '';
      return startsSentence && index === 0
        ? body.charAt(0).toUpperCase() + body.slice(1)
        : body;
    })
    .filter(Boolean)
    .join('\n');

  const firstWord = fixWord(words[0] ?? '').toLowerCase();

  // A mid-phrase question needs an explicit mark; a phrase that starts with
  // a question word ends with one.
  if (endMark === '.' && startsSentence && QUESTION_STARTERS.has(firstWord)) {
    endMark = '?';
  }

  const withMark = /[.!?]$/.test(finished) ? finished : `${finished}${endMark}`;
  if (paragraphBreak) return `\n\n${withMark}\n\n`;
  return withMark;
}
