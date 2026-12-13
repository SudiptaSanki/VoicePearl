import { useEffect, useMemo, useState } from 'react';

const languageNames =
  typeof Intl !== 'undefined' && 'DisplayNames' in Intl
    ? new Intl.DisplayNames(['en'], { type: 'language' })
    : null;

export function languageName(lang: string): string {
  const base = lang.split('-')[0];
  try {
    const name = languageNames?.of(base);
    if (name) return name.charAt(0).toUpperCase() + name.slice(1);
  } catch {
    // Fall through to the tag.
  }
  return base.toUpperCase();
}

export function shortVoiceName(name: string): string {
  return name
    .replace(/^Microsoft\s+/i, '')
    .replace(/^Google\s+/i, '')
    .replace(/\s*\(.*?\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Score an English voice for the Automatic default. Legacy desktop voices
 * (Microsoft David/Zira, Alex) are perfectly intelligible but sound robotic,
 * so the natural/neural online voices most builds of Chrome and Edge now
 * ship are preferred when they exist. A local voice still wins ties, and
 * when nothing better is installed the old default is picked as before.
 */
function voiceScore(voice: SpeechSynthesisVoice): number {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  let score = 0;

  if (lang === 'en-us') score += 40;
  else if (lang.startsWith('en-us')) score += 30;
  else if (lang === 'en-gb') score += 25;
  else if (lang.startsWith('en')) score += 15;

  if (/natural|neural/.test(name)) score += 100;
  if (/premium|enhanced|clarity/.test(name)) score += 80;
  if (/\bonline\b/.test(name)) score += 20;
  if (/google/.test(name)) score += 35;
  if (/samantha|aria|jenny|sonia|ryan|ava|allison|karen|kate|serena|fiona|veena/.test(name)) {
    score += 25;
  }
  if (/david|zira|alex|fred|daniel|susan/.test(name) && !/natural|neural/.test(name)) {
    score -= 40;
  }

  if (voice.default) score += 10;
  if (voice.localService) score += 5;
  return score;
}

export function pickDefaultVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const english = voices.filter((voice) => voice.lang.toLowerCase().startsWith('en'));
  if (english.length === 0) return voices[0];

  return [...english].sort((a, b) => {
    const diff = voiceScore(b) - voiceScore(a);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  })[0];
}

export function useVoices() {
  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (!supported) return;

    const synth = window.speechSynthesis;
    const timers: number[] = [];
    const load = () => {
      const next = synth.getVoices();
      if (next.length > 0) setVoices(next);
    };

    load();
    synth.addEventListener?.('voiceschanged', load);
    timers.push(window.setTimeout(load, 350));
    timers.push(window.setTimeout(load, 1200));

    return () => {
      synth.removeEventListener?.('voiceschanged', load);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [supported]);

  const sorted = useMemo(
    () =>
      [...voices].sort((a, b) => {
        const language = a.lang.localeCompare(b.lang);
        return language !== 0 ? language : a.name.localeCompare(b.name);
      }),
    [voices],
  );

  return { supported, voices: sorted };
}
