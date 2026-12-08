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
      <rect x="1" y="1" width="30" height="30" rx="9" fill="var(--accent)" />
      <path
        d="M9.5 19.5v-7M14 22.5v-13M18.5 20v-8M23 17.5v-3"
        fill="none"
        stroke="var(--on-accent)"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <circle cx="24.5" cy="8.5" r="1.7" fill="var(--ink)" opacity=".9" />
    </svg>
  );
}
