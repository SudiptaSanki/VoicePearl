import { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Gauge,
  HardDrive,
  Moon,
  Palette,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Type,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type { CleanupOptions, CleanupStats } from '../lib/normalize';
import { cleanupOptionMeta } from '../lib/normalize';
import { plural } from '../lib/plural';
import { languageName, shortVoiceName } from '../hooks/useVoices';
import type {
  HighlightColor,
  HighlightMode,
  PanelTab,
  ReadingFont,
  Theme,
} from '../types';

interface SpeedPreset {
  id: string;
  label: string;
  rate: number;
  pitch: number;
  volume: number;
}

const speedPresets: SpeedPreset[] = [
  { id: 'natural', label: 'Natural', rate: 1, pitch: 1, volume: 1 },
  { id: 'calm', label: 'Calm', rate: 0.85, pitch: 0.92, volume: 0.9 },
  { id: 'bright', label: 'Bright', rate: 1.12, pitch: 1.14, volume: 1 },
  { id: 'story', label: 'Storyteller', rate: 0.92, pitch: 0.96, volume: 1 },
];

const tabs: Array<{ id: PanelTab; label: string; icon: typeof Volume2 }> = [
  { id: 'voice', label: 'Voice', icon: Volume2 },
  { id: 'speed', label: 'Speed', icon: Gauge },
  { id: 'cleanup', label: 'Clean-up', icon: Wand2 },
  { id: 'appearance', label: 'Look', icon: Palette },
];

const highlightModes: Array<{ id: HighlightMode; label: string; hint: string }> = [
  { id: 'sentence-word', label: 'Sentence and word', hint: 'Full follow-along guidance.' },
  { id: 'sentence', label: 'Sentence only', hint: 'A quieter page while listening.' },
  { id: 'word', label: 'Word only', hint: 'Keep the page still; mark the word.' },
  { id: 'none', label: 'None', hint: 'Read without any highlight.' },
];

const highlightColors: Array<{ id: HighlightColor; label: string }> = [
  { id: 'ember', label: 'Ember' },
  { id: 'mint', label: 'Mint' },
  { id: 'sky', label: 'Sky' },
  { id: 'rose', label: 'Rose' },
];

interface SettingsPanelProps {
  tab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  onClose: () => void;
  supported: boolean;
  voices: SpeechSynthesisVoice[];
  voice: SpeechSynthesisVoice | null;
  voiceURI: string;
  onChooseVoice: (voice: SpeechSynthesisVoice | null) => void;
  onPreviewVoice: (voice: SpeechSynthesisVoice) => void;
  dictationEngine: 'local' | 'browser';
  onDictationEngineChange: (engine: 'local' | 'browser') => void;
  dictationSupported: boolean;
  rate: number;
  pitch: number;
  volume: number;
  onRateChange: (value: number) => void;
  onPitchChange: (value: number) => void;
  onVolumeChange: (value: number) => void;
  onApplyPreset: (preset: SpeedPreset) => void;
  options: CleanupOptions;
  onOptionChange: (key: keyof CleanupOptions, value: boolean) => void;
  onResetOptions: () => void;
  stats: CleanupStats;
  cleanedPreview: string;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  highlightMode: HighlightMode;
  onHighlightModeChange: (mode: HighlightMode) => void;
  highlightColor: HighlightColor;
  onHighlightColorChange: (color: HighlightColor) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  readingFont: ReadingFont;
  onReadingFontChange: (font: ReadingFont) => void;
}

function VoiceTab({
  supported,
  voices,
  voice,
  voiceURI,
  onChooseVoice,
  onPreviewVoice,
  dictationEngine,
  onDictationEngineChange,
  dictationSupported,
}: Pick<
  SettingsPanelProps,
  | 'supported'
  | 'voices'
  | 'voice'
  | 'voiceURI'
  | 'onChooseVoice'
  | 'onPreviewVoice'
  | 'dictationEngine'
  | 'onDictationEngineChange'
  | 'dictationSupported'
>) {
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const search = query.trim().toLowerCase();
    const filtered = search
      ? voices.filter(
          (item) =>
            item.name.toLowerCase().includes(search) ||
            item.lang.toLowerCase().includes(search) ||
            languageName(item.lang).toLowerCase().includes(search),
        )
      : voices;

    const map = new Map<string, SpeechSynthesisVoice[]>();
    for (const item of filtered) {
      const key = languageName(item.lang);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [query, voices]);

  if (!supported) {
    return (
      <div className="panel-empty">
        <span className="panel-empty__icon" aria-hidden="true">
          <Volume2 size={22} />
        </span>
        <h3>This browser cannot speak.</h3>
        <p>
          The Web Speech API is missing. Open this page in Chrome, Edge, or Safari on a device with
          voices installed.
        </p>
      </div>
    );
  }

  return (
    <div className="panel-section-stack">
      <div className="voice-search">
        <Search size={15} aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search voices or languages"
          aria-label="Search voices"
          type="search"
        />
      </div>

      <div className="voice-note">
        <span className="voice-note__chip">
          <HardDrive size={12} aria-hidden="true" />
          On-device
        </span>
        <span className="voice-note__chip">
          <Cloud size={12} aria-hidden="true" />
          Cloud
        </span>
        <p>
          Cloud voices can send the text to the browser vendor. On-device voices read locally.
        </p>
      </div>

      <div className="voice-list">
        <button
          type="button"
          className={`voice-row voice-row--auto ${voiceURI === '' ? 'is-selected' : ''}`}
          onClick={() => onChooseVoice(null)}
        >
          <span className="voice-row__avatar" aria-hidden="true">
            <Sparkles size={15} />
          </span>
          <span className="voice-row__copy">
            <span className="voice-row__name">Automatic</span>
            <span className="voice-row__meta">
              Pick the most natural English voice available here
            </span>
          </span>
          {voiceURI === '' ? <Check size={16} className="voice-row__check" /> : null}
        </button>

        {groups.length === 0 ? (
          <div className="voice-list__empty">No voices match “{query}”.</div>
        ) : (
          groups.map(([language, list]) => (
            <div className="voice-group" key={language}>
              <div className="voice-group__head">
                <span>{language}</span>
                <span>{list.length}</span>
              </div>
              {list.map((item) => {
                const selected = voiceURI === item.voiceURI;
                return (
                  <div className={`voice-row ${selected ? 'is-selected' : ''}`} key={item.voiceURI}>
                    <button
                      type="button"
                      className="voice-row__main"
                      onClick={() => onChooseVoice(item)}
                    >
                      <span className="voice-row__avatar" aria-hidden="true">
                        {shortVoiceName(item.name).slice(0, 1).toUpperCase()}
                      </span>
                      <span className="voice-row__copy">
                        <span className="voice-row__name">{shortVoiceName(item.name)}</span>
                        <span className="voice-row__meta">
                          {item.lang}
                          <span className="voice-row__badge">
                            {item.localService ? (
                              <>
                                <HardDrive size={10} aria-hidden="true" /> On device
                              </>
                            ) : (
                              <>
                                <Cloud size={10} aria-hidden="true" /> Cloud
                              </>
                            )}
                          </span>
                        </span>
                      </span>
                      {selected ? <Check size={16} className="voice-row__check" /> : null}
                    </button>
                    <button
                      type="button"
                      className="voice-row__preview"
                      onClick={() => onPreviewVoice(item)}
                      aria-label={`Preview ${item.name}`}
                      title="Preview this voice"
                    >
                      <Play size={13} fill="currentColor" />
                    </button>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>

      <section className="appearance-block">
        <span className="panel-eyebrow">Dictation engine</span>
        <div className="segmented" role="group" aria-label="Dictation engine">
          <button
            type="button"
            className={dictationEngine === 'local' ? 'is-active' : ''}
            onClick={() => onDictationEngineChange('local')}
            aria-pressed={dictationEngine === 'local'}
          >
            <HardDrive size={15} /> On this device
          </button>
          <button
            type="button"
            className={dictationEngine === 'browser' ? 'is-active' : ''}
            onClick={() => onDictationEngineChange('browser')}
            aria-pressed={dictationEngine === 'browser'}
            disabled={!dictationSupported}
          >
            <Cloud size={15} /> Browser service
          </button>
        </div>
        <p className="panel-footnote">
          {dictationEngine === 'local'
            ? 'On-device dictation transcribes locally with a small English model (about 40 MB, downloaded once). Audio never leaves this device. Punctuation is added by rules.'
            : dictationSupported
              ? 'The browser service transcribes faster and understands more languages, but Chrome and Edge may send microphone audio to their vendor.'
              : 'The browser service is not available in this browser. On-device dictation still works.'}
        </p>
      </section>

      {voice ? (
        <p className="panel-footnote">
          Reading with <strong>{shortVoiceName(voice.name)}</strong>. Select a voice to keep it for
          next time.
        </p>
      ) : null}
    </div>
  );
}

function SliderRow({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  hint?: string;
}) {
  return (
    <label className="slider-row">
      <span className="slider-row__head">
        <span>{label}</span>
        <span className="slider-row__value">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {hint ? <span className="slider-row__hint">{hint}</span> : null}
    </label>
  );
}

function SpeedTab({
  rate,
  pitch,
  volume,
  onRateChange,
  onPitchChange,
  onVolumeChange,
  onApplyPreset,
}: Pick<
  SettingsPanelProps,
  | 'rate'
  | 'pitch'
  | 'volume'
  | 'onRateChange'
  | 'onPitchChange'
  | 'onVolumeChange'
  | 'onApplyPreset'
>) {
  const activePreset = speedPresets.find(
    (preset) =>
      Math.abs(preset.rate - rate) < 0.01 &&
      Math.abs(preset.pitch - pitch) < 0.01 &&
      Math.abs(preset.volume - volume) < 0.01,
  );

  return (
    <div className="panel-section-stack">
      <div className="speed-hero">
        <span className="speed-hero__value">{rate.toFixed(2)}×</span>
        <span className="speed-hero__label">reading speed</span>
        <div className="speed-hero__ticks" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((tick) => (
            <span key={tick} />
          ))}
        </div>
      </div>

      <div className="speed-presets" role="group" aria-label="Voice styles">
        {speedPresets.map((preset) => (
          <button
            type="button"
            key={preset.id}
            className={activePreset?.id === preset.id ? 'is-active' : ''}
            onClick={() => onApplyPreset(preset)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="slider-stack">
        <SliderRow
          label="Speed"
          value={rate}
          display={`${rate.toFixed(2)}×`}
          min={0.5}
          max={2}
          step={0.05}
          onChange={onRateChange}
          hint="0.5× is slow enough to study. 2× is a fast skim."
        />
        <SliderRow
          label="Pitch"
          value={pitch}
          display={pitch.toFixed(2)}
          min={0.5}
          max={1.5}
          step={0.05}
          onChange={onPitchChange}
          hint="Lower pitches feel calm; higher pitches feel brighter."
        />
        <SliderRow
          label="Volume"
          value={volume}
          display={`${Math.round(volume * 100)}%`}
          min={0}
          max={1}
          step={0.05}
          onChange={onVolumeChange}
          hint="The browser's own volume still applies."
        />
      </div>

      <p className="panel-footnote">
        Slider changes reach the voice at the next passage. A new voice or style restarts the
        current passage right away.
      </p>
    </div>
  );
}

function CleanupTab({
  options,
  onOptionChange,
  onResetOptions,
  stats,
  cleanedPreview,
}: Pick<
  SettingsPanelProps,
  'options' | 'onOptionChange' | 'onResetOptions' | 'stats' | 'cleanedPreview'
>) {
  const statItems = [
    stats.math > 0 ? `${plural(stats.math, 'equation')} translated` : '',
    stats.codeBlocks > 0 ? `${plural(stats.codeBlocks, 'code block')} found` : '',
    stats.links > 0 ? `${plural(stats.links, 'link')} found` : '',
    stats.emoji > 0 ? `${plural(stats.emoji, 'emoji')} removed` : '',
    stats.boilerplate > 0 ? `${plural(stats.boilerplate, 'header/footer line')} removed` : '',
  ].filter(Boolean);

  return (
    <div className="panel-section-stack">
      <div className="cleanup-intro">
        <span className="panel-eyebrow">Deterministic, local, and predictable</span>
        <p>
          It reads the notation first, then removes what a voice should never say. No model, no
          request, no guesswork.
        </p>
      </div>

      <div className="cleanup-switches">
        {cleanupOptionMeta.map((item) => {
          const enabled = options[item.key];
          return (
            <button
              type="button"
              className={`switch-row ${enabled ? 'is-on' : ''}`}
              key={item.key}
              role="switch"
              aria-checked={enabled}
              onClick={() => onOptionChange(item.key, !enabled)}
            >
              <span className="switch-row__copy">
                <span className="switch-row__label">{item.label}</span>
                <span className="switch-row__hint">{item.hint}</span>
              </span>
              <span className="switch" aria-hidden="true">
                <span />
              </span>
            </button>
          );
        })}
      </div>

      <div className="cleanup-stat-row">
        {statItems.length > 0 ? (
          statItems.map((label) => (
            <span key={label} className="cleanup-stat">
              {label}
            </span>
          ))
        ) : (
          <span className="cleanup-stat cleanup-stat--quiet">Nothing noisy found in this text.</span>
        )}
      </div>

      <div className="panel-preview">
        <span className="panel-eyebrow">What the voice receives</span>
        <p>
          {cleanedPreview
            ? `${cleanedPreview.slice(0, 420)}${cleanedPreview.length > 420 ? '…' : ''}`
            : 'There is no readable text yet. The cleaned passage will appear here.'}
        </p>
      </div>

      <button type="button" className="reset-button" onClick={onResetOptions}>
        <RotateCcw size={14} aria-hidden="true" />
        Restore the default rules
      </button>

      <p className="panel-footnote">
        These rules run on every keystroke. The full clean-up engine is a single local module with
        no dependencies.
      </p>
    </div>
  );
}

function AppearanceTab({
  theme,
  onThemeChange,
  fontSize,
  onFontSizeChange,
  readingFont,
  onReadingFontChange,
  highlightMode,
  onHighlightModeChange,
  highlightColor,
  onHighlightColorChange,
}: Pick<
  SettingsPanelProps,
  | 'theme'
  | 'onThemeChange'
  | 'fontSize'
  | 'onFontSizeChange'
  | 'readingFont'
  | 'onReadingFontChange'
  | 'highlightMode'
  | 'onHighlightModeChange'
  | 'highlightColor'
  | 'onHighlightColorChange'
>) {
  return (
    <div className="panel-section-stack">
      <section className="appearance-block">
        <span className="panel-eyebrow">Theme</span>
        <div className="segmented">
          <button
            type="button"
            className={theme === 'light' ? 'is-active' : ''}
            onClick={() => onThemeChange('light')}
            aria-pressed={theme === 'light'}
          >
            <Sun size={15} /> Light
          </button>
          <button
            type="button"
            className={theme === 'dark' ? 'is-active' : ''}
            onClick={() => onThemeChange('dark')}
            aria-pressed={theme === 'dark'}
          >
            <Moon size={15} /> Dark
          </button>
        </div>
      </section>

      <section className="appearance-block">
        <span className="panel-eyebrow">Reading typeface</span>
        <div className="segmented">
          <button
            type="button"
            className={readingFont === 'serif' ? 'is-active' : ''}
            onClick={() => onReadingFontChange('serif')}
            aria-pressed={readingFont === 'serif'}
          >
            <Type size={15} className="serif-icon" /> Editorial
          </button>
          <button
            type="button"
            className={readingFont === 'sans' ? 'is-active' : ''}
            onClick={() => onReadingFontChange('sans')}
            aria-pressed={readingFont === 'sans'}
          >
            <Type size={15} /> Neutral
          </button>
        </div>
      </section>

      <section className="appearance-block">
        <SliderRow
          label="Text size"
          value={fontSize}
          display={`${fontSize} px`}
          min={15}
          max={28}
          step={1}
          onChange={onFontSizeChange}
        />
      </section>

      <section className="appearance-block">
        <span className="panel-eyebrow">Follow-along highlight</span>
        <div className="highlight-modes">
          {highlightModes.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`highlight-mode ${highlightMode === item.id ? 'is-active' : ''}`}
              onClick={() => onHighlightModeChange(item.id)}
              aria-pressed={highlightMode === item.id}
            >
              <span className="highlight-mode__dot" aria-hidden="true" />
              <span>
                <strong>{item.label}</strong>
                <span>{item.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="appearance-block">
        <span className="panel-eyebrow">Highlight color</span>
        <div className="swatches" role="group" aria-label="Highlight color">
          {highlightColors.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`swatch swatch--${item.id} ${
                highlightColor === item.id ? 'is-active' : ''
              }`}
              onClick={() => onHighlightColorChange(item.id)}
              aria-label={item.label}
              aria-pressed={highlightColor === item.id}
              title={item.label}
            />
          ))}
        </div>
      </section>

      <p className="panel-footnote">Appearance settings are saved in this browser.</p>
    </div>
  );
}

export function SettingsPanel(props: SettingsPanelProps) {
  const { tab, onTabChange, onClose } = props;

  return (
    <div className="panel-layer" role="presentation">
      <button type="button" className="panel-scrim" onClick={onClose} aria-label="Close settings" />
      <aside className="settings-panel" role="dialog" aria-modal="true" aria-label="Reader settings">
        <header className="settings-panel__head">
          <div>
            <span className="panel-eyebrow">Reader settings</span>
            <h2>Make it yours</h2>
          </div>
          <button type="button" className="panel-close" onClick={onClose} aria-label="Close settings" autoFocus>
            <X size={18} />
          </button>
        </header>

        <div className="panel-tabs" role="tablist" aria-label="Settings sections">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.id}
                role="tab"
                aria-selected={tab === item.id}
                className={tab === item.id ? 'is-active' : ''}
                onClick={() => onTabChange(item.id)}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="settings-panel__body">
          {tab === 'voice' ? <VoiceTab {...props} /> : null}
          {tab === 'speed' ? <SpeedTab {...props} /> : null}
          {tab === 'cleanup' ? <CleanupTab {...props} /> : null}
          {tab === 'appearance' ? <AppearanceTab {...props} /> : null}
        </div>

        <footer className="settings-panel__foot">
          <SlidersHorizontal size={13} aria-hidden="true" />
          Every setting is stored on this device.
        </footer>
      </aside>
    </div>
  );
}
