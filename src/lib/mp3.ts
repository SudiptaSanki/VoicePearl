import { chunkForSpeech } from './chunk';

/**
 * Offline MP3 export with a local neural voice (Kokoro). Browser speech
 * cannot be recorded, so export generates fresh audio on this device: the
 * model (about 90 MB, q8) downloads once from Hugging Face and is cached by
 * the browser; the text itself never leaves the tab. After the first
 * download, exports work offline.
 */

const KOKORO_CDN = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';
const KOKORO_MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';

interface RawAudioLike {
  audio: Float32Array;
  sampling_rate: number;
}

interface KokoroInstance {
  generate(text: string, options: { voice: string; speed?: number }): Promise<RawAudioLike>;
}

interface KokoroModule {
  KokoroTTS: {
    from_pretrained(
      modelId: string,
      options: {
        dtype: string;
        progress_callback?: (info: {
          status?: string;
          file?: string;
          progress?: number;
          loaded?: number;
          total?: number;
        }) => void;
      },
    ): Promise<KokoroInstance>;
  };
}

const MALE_HINTS =
  /david|mark|george|daniel|alex|fred|ryan|eric|guy|thomas|christopher|james|william|brian|arthur|adam|michael|lewis|freddie/;

/** Map the browser-selected voice to the closest Kokoro voice by language and gender. */
export function kokoroVoiceFor(lang: string, voiceName: string): string {
  const code = lang.toLowerCase();
  const male = MALE_HINTS.test(voiceName.toLowerCase());

  if (code.startsWith('en-gb')) return male ? 'bm_george' : 'bf_emma';
  if (code.startsWith('es')) return male ? 'em_alex' : 'ef_dora';
  if (code.startsWith('fr')) return 'ff_siwis';
  if (code.startsWith('hi')) return male ? 'hm_omega' : 'hf_alpha';
  if (code.startsWith('it')) return male ? 'im_nicola' : 'if_sara';
  if (code.startsWith('pt')) return male ? 'pm_alex' : 'pf_dora';
  if (code.startsWith('ja')) return male ? 'jm_kumo' : 'jf_alpha';
  if (code.startsWith('ko')) return male ? 'km_alpha' : 'kf_alpha';
  if (code.startsWith('zh')) return male ? 'zm_yunjian' : 'zf_xiaobei';
  return male ? 'am_michael' : 'af_heart';
}

let kokoroPromise: Promise<KokoroInstance> | null = null;

async function loadKokoro(onProgress?: (message: string) => void): Promise<KokoroInstance> {
  const mod = (await import(/* @vite-ignore */ KOKORO_CDN)) as unknown as KokoroModule;
  return mod.KokoroTTS.from_pretrained(KOKORO_MODEL, {
    dtype: 'q8',
    progress_callback: (info) => {
      if (!onProgress) return;
      const percent =
        typeof info.loaded === 'number' && typeof info.total === 'number' && info.total > 0
          ? Math.round((info.loaded / info.total) * 100)
          : typeof info.progress === 'number'
            ? Math.round(info.progress <= 1 ? info.progress * 100 : info.progress)
            : null;
      if (percent !== null && info.file) {
        onProgress(`Downloading the neural voice — ${info.file} ${percent}% (once only)`);
      } else if (info.status === 'done') {
        onProgress('Voice ready. Reading your page…');
      }
    },
  });
}

async function encodeMp3(samples: Float32Array, sampleRate: number): Promise<Blob> {
  const { Mp3Encoder } = await import('@breezystack/lamejs');

  const encoder = new Mp3Encoder(1, sampleRate, 128);
  const parts: Uint8Array[] = [];
  const frame = 1152;
  for (let start = 0; start < samples.length; start += frame) {
    const slice = samples.subarray(start, start + frame);
    const pcm = new Int16Array(slice.length);
    for (let i = 0; i < slice.length; i += 1) {
      const clamped = Math.max(-1, Math.min(1, slice[i]));
      pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }
    parts.push(encoder.encodeBuffer(pcm));
  }
  parts.push(encoder.flush());
  return new Blob(parts as BlobPart[], { type: 'audio/mpeg' });
}

export async function exportTextToMp3(
  text: string,
  options: {
    voiceId: string;
    speed: number;
    onProgress?: (message: string) => void;
  },
): Promise<Blob> {
  const pieces = chunkForSpeech(text).map((chunk) => chunk.text);
  if (pieces.length === 0) throw new Error('There is no readable text to export.');

  options.onProgress?.('Loading the neural voice…');
  kokoroPromise ??= loadKokoro(options.onProgress);
  let tts: KokoroInstance;
  try {
    tts = await kokoroPromise;
  } catch (cause) {
    kokoroPromise = null;
    throw cause;
  }

  const speed = Math.max(0.75, Math.min(1.75, options.speed || 1));
  let voiceId = options.voiceId;
  const collected: Float32Array[] = [];
  let sampleRate = 24000;

  for (let index = 0; index < pieces.length; index += 1) {
    options.onProgress?.(`Reading aloud for MP3… ${index + 1} of ${pieces.length}`);
    let audio: RawAudioLike;
    try {
      audio = await tts.generate(pieces[index], { voice: voiceId, speed });
    } catch {
      if (voiceId === 'af_heart') throw new Error('The neural voice could not read this text.');
      voiceId = 'af_heart';
      audio = await tts.generate(pieces[index], { voice: voiceId, speed });
    }
    sampleRate = audio.sampling_rate || sampleRate;
    collected.push(audio.audio);
  }

  options.onProgress?.('Turning the voice into MP3…');
  const total = collected.reduce((sum, part) => sum + part.length, 0);
  const samples = new Float32Array(total);
  let offset = 0;
  for (const part of collected) {
    samples.set(part, offset);
    offset += part.length;
  }
  return encodeMp3(samples, sampleRate);
}
