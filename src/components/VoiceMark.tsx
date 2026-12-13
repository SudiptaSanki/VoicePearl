interface VoiceMarkProps {
  className?: string;
}

export function VoiceMark({ className = '' }: VoiceMarkProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <g
        fill="none"
        stroke="var(--accent)"
        strokeWidth="3.4"
        strokeLinecap="round"
      >
        <path d="M6.5 13.5v5" />
        <path d="M12.5 9v14" />
        <path d="M18.5 11.5v9" />
        <path d="M24.5 14.5v3" />
      </g>
      <circle cx="28.5" cy="6.5" r="2" fill="var(--ink)" />
    </svg>
  );
}
