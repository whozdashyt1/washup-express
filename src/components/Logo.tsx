export function Wordmark({ className = "h-11 sm:h-12" }: { className?: string }) {
  return (
    <img
      src="/washup-logo.png"
      alt="WashUp Express Car Wash"
      width={652}
      height={342}
      className={`${className} w-auto shrink-0 rounded-md bg-black object-contain`}
    />
  );
}

export function WashMark() {
  return <Wordmark className="h-10" />;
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
