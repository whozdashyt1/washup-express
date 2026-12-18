export function Wordmark() {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-wu-blue text-sm font-black text-white">
      WU
    </div>
  );
}

export function WashMark() {
  return (
    <svg width="32" height="24" viewBox="0 0 64 48" aria-hidden="true" className="shrink-0">
      <path d="M8 22 C16 8, 40 6, 54 18" fill="none" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" />
      <rect x="6" y="34" width="32" height="6" rx="3" fill="#6BC048" />
      <path d="M44 38 L53 12 M53 12 L46 17 M53 12 L58 19" fill="none" stroke="#6BC048" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function QrMark() {
  return (
    <svg width="46" height="46" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#0D2B56"
        d="M3 3h7v7H3V3zm2 2v3h3V5H5zm9-2h7v7h-7V3zm2 2v3h3V5h-3zM3 14h7v7H3v-7zm2 2v3h3v-3H5zm9-2h3v3h-3v-3zm4 0h3v3h-3v-3zm-4 4h3v3h-3v-3zm4 0h3v3h-3v-3z"
      />
    </svg>
  );
}
