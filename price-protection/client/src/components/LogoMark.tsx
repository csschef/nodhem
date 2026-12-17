export function LogoMark({ className }: { className?: string }) {
  return (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 54 58" aria-hidden="true" focusable="false">
      <path
        d="M5 46.3L5 33.7M9.74 22.26L22.26 9.74M31.74 9.74L44.26 22.26M49 33.7L49 46.3M42.3 53L11.7 53"
        fill="none"
        stroke="currentColor"
        strokeWidth="4.5"
      />
      <g fill="currentColor">
        <circle cx="5" cy="53" r="4.5" />
        <circle cx="5" cy="27" r="4.5" />
        <circle cx="27" cy="5" r="4.5" />
        <circle cx="49" cy="27" r="4.5" />
        <circle cx="49" cy="53" r="4.5" />
      </g>
    </svg>
  );
}
