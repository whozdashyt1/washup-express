export function Wordmark({ className = "h-11 sm:h-12", badge = false }: { className?: string; badge?: boolean }) {
  const image = (
    <img
      src="/washup-logo.png?v=3"
      alt="WashUp Express Car Wash"
      width={656}
      height={346}
      className={`${className} w-auto shrink-0 object-contain`}
    />
  );
  if (!badge) return image;
  return <span className="inline-flex items-center rounded-xl bg-white/95 px-2.5 py-1 shadow-sm">{image}</span>;
}

export function WashMark() {
  return <Wordmark className="h-9" badge />;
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
