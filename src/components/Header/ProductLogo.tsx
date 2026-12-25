// GENERATED FILE — do not edit by hand.
// Source: backoffice/universal-platform/scripts/app-marks/marks.mjs
// Regenerate: node scripts/app-marks/build.mjs (from backoffice/universal-platform)
// Mark: Universal Prompter — Lines of a script, with an arrow at the one to read; on hover they roll up by a line.
// Hover: The words roll up by a line, and the next one arrives at the arrow.
//
// Icon-only by design: the SDK's UniversalAppsNavBar renders the product name
// from its catalogue beside this slot, so a wordmark here would print it twice.

const CSS = `
  /* Resting states */
  .uam-prompter-one { transform: translateY(0); opacity: 1; transition: transform .6s cubic-bezier(0.33,1,0.68,1), opacity .4s ease; }
  .uam-prompter-two { transform: translateY(0); transition: transform .6s cubic-bezier(0.33,1,0.68,1); }
  .uam-prompter-three { transform: translateY(0); transition: transform .6s cubic-bezier(0.33,1,0.68,1); }

  /* Active states */
  .uam-host-prompter:hover .uam-prompter-one,
  .uam-host-prompter:focus-visible .uam-prompter-one { transform: translateY(-12px); opacity: 0; }
  .uam-host-prompter:hover .uam-prompter-two,
  .uam-host-prompter:focus-visible .uam-prompter-two { transform: translateY(-14px); }
  .uam-host-prompter:hover .uam-prompter-three,
  .uam-host-prompter:focus-visible .uam-prompter-three { transform: translateY(-14px); }

  @media (prefers-reduced-motion: reduce) {
    .uam-prompter-one,
    .uam-prompter-two,
    .uam-prompter-three { transition: none !important; }
  }
`

export default function ProductLogo() {
  return (
    <span
      className="uam-host-prompter inline-flex h-6 w-6 shrink-0 items-center justify-center"
      aria-hidden="true"
    >
      <style>{CSS}</style>
      <svg viewBox="0 0 64 64" className="h-6 w-6" aria-hidden="true">
        <defs>
          <linearGradient id="uam-nav-prompter-tile" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fe8c01" />
            <stop offset="1" stopColor="#e05504" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="14" fill="url(#uam-nav-prompter-tile)" />
        <path d="M9 13 L20 20.5 L9 28 Z" fill="#ffffff" />
        <rect x={25} y={16.5} width={29} height={8} rx={4} fill="#ffffff" className="uam-prompter-one" />
        <rect x={25} y={30.5} width={22} height={8} rx={4} fill="#fed7aa" className="uam-prompter-two" />
        <rect x={25} y={44.5} width={27} height={8} rx={4} fill="#fed7aa" className="uam-prompter-three" />
      </svg>
    </span>
  )
}
