import { Check, ChevronRight, ListChecks, Lock, Minus, Volume2 } from 'lucide-react';
import { formatDuration } from '../lib/chunk';
import type { CleanupOptions, CleanupStats } from '../lib/normalize';
import { plural } from '../lib/plural';

interface SidebarProps {
  title: string;
  words: number;
  seconds: number;
  stats: CleanupStats;
  options: CleanupOptions;
  voiceName: string;
  voiceLanguage: string;
  voiceLocal: boolean | null;
  hasVoices: boolean;
  onOpenVoice: () => void;
  onOpenCleanup: () => void;
  onOpenSummary: () => void;
  onOptionChange: (key: keyof CleanupOptions, value: boolean) => void;
  onHowItWorks: () => void;
}

function FilterRow({
  enabled,
  label,
  onToggle,
}: {
  enabled: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className={`filter-row ${enabled ? 'is-on' : 'is-off'}`}
        role="switch"
        aria-checked={enabled}
        aria-label={label}
        title={enabled ? `Turn ${label.toLowerCase()} off` : `Turn ${label.toLowerCase()} on`}
        onClick={onToggle}
      >
        <span className="filter-row__mark" aria-hidden="true">
          {enabled ? <Check size={12} /> : <Minus size={12} />}
        </span>
        <span>{label}</span>
      </button>
    </li>
  );
}

export function Sidebar({
  title,
  words,
  seconds,
  stats,
  options,
  voiceName,
  voiceLanguage,
  voiceLocal,
  hasVoices,
  onOpenVoice,
  onOpenCleanup,
  onOpenSummary,
  onOptionChange,
  onHowItWorks,
}: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Reading details">
      <div className="sidebar__document">
        <span className="sidebar__label">Now reading</span>
        <h2 className="sidebar__title">{title || 'Untitled paste'}</h2>
        <div className="sidebar__stats">
          <span>{plural(words, 'word')}</span>
          <span>{formatDuration(seconds)}</span>
        </div>
      </div>

      <button type="button" className="voice-card" onClick={onOpenVoice}>
        <span className="voice-card__icon" aria-hidden="true">
          <Volume2 size={17} />
        </span>
        <span className="voice-card__copy">
          <span className="voice-card__label">Voice</span>
          <span className="voice-card__name">{voiceName}</span>
          <span className="voice-card__meta">
            {voiceLanguage}
            {voiceLocal === true ? ' · on this device' : voiceLocal === false ? ' · cloud voice' : ''}
            {!hasVoices ? ' · loading voices' : ''}
          </span>
        </span>
        <ChevronRight size={16} aria-hidden="true" />
      </button>

      <section className="sidebar__section">
        <div className="sidebar__section-head">
          <h3>Text filter</h3>
          <button type="button" onClick={onOpenCleanup}>
            Edit
          </button>
        </div>
        <ul className="filter-list">
          <FilterRow
            enabled={options.readMath}
            label="Read math"
            onToggle={() => onOptionChange('readMath', !options.readMath)}
          />
          <FilterRow
            enabled={options.stripMarkdown}
            label="Strip markdown"
            onToggle={() => onOptionChange('stripMarkdown', !options.stripMarkdown)}
          />
          <FilterRow
            enabled={options.readCode}
            label="Read code"
            onToggle={() => onOptionChange('readCode', !options.readCode)}
          />
          <FilterRow
            enabled={options.readUrls}
            label="Read links"
            onToggle={() => onOptionChange('readUrls', !options.readUrls)}
          />
          <FilterRow
            enabled={options.expandAbbreviations}
            label="Expand short forms"
            onToggle={() =>
              onOptionChange('expandAbbreviations', !options.expandAbbreviations)
            }
          />
          <FilterRow
            enabled={options.skipBoilerplate}
            label="Skip headers & footers"
            onToggle={() => onOptionChange('skipBoilerplate', !options.skipBoilerplate)}
          />
          <FilterRow
            enabled={options.neutralizeMarkup}
            label="Soften stray markup"
            onToggle={() => onOptionChange('neutralizeMarkup', !options.neutralizeMarkup)}
          />
        </ul>
        <p className="sidebar__filter-note">
          {stats.math > 0 || stats.codeBlocks > 0 || stats.links > 0
            ? [
                stats.math > 0
                  ? options.readMath
                    ? `${plural(stats.math, 'equation')} converted`
                    : `${plural(stats.math, 'equation')} removed`
                  : '',
                stats.codeBlocks > 0
                  ? options.readCode
                    ? `${plural(stats.codeBlocks, 'code block')} read`
                    : `${plural(stats.codeBlocks, 'code block')} skipped`
                  : '',
                stats.links > 0
                  ? options.readUrls
                    ? `${plural(stats.links, 'link')} named`
                    : `${plural(stats.links, 'link')} skipped`
                  : '',
              ]
                .filter(Boolean)
                .join(' · ')
            : 'Nothing noisy found yet.'}
        </p>
      </section>

      <button
        type="button"
        className="sidebar-summary"
        onClick={onOpenSummary}
        disabled={words === 0}
      >
        <span className="sidebar-summary__icon" aria-hidden="true">
          <ListChecks size={16} />
        </span>
        <span>Summary & notes</span>
        <ChevronRight size={15} aria-hidden="true" />
      </button>

      <div className="sidebar__footer">
        <span>
          <Lock size={13} aria-hidden="true" />
          Nothing leaves this tab.
        </span>
        <span className="sidebar__format">TXT and Markdown only</span>
        <button type="button" onClick={onHowItWorks}>
          How the cleaner works
        </button>
      </div>
    </aside>
  );
}
