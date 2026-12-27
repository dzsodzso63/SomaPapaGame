/**
 * A Soma & Papa közös logó komponense.
 * A `size` paraméterrel (props) bármilyen méretben meg tudjuk jeleníteni.
 */
interface LogoProps {
  /** A logó szélessége és magassága pixelben (alapértelmezett: 40) */
  size?: number;
}

export function Logo({ size = 40 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient
          id="sp-logo-gradient"
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#sp-logo-gradient)" />
      <circle cx="50" cy="14" r="5" fill="#FDE047" />
      <text
        x="32"
        y="41"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="system-ui, -apple-system, sans-serif"
        fontSize="23"
        fontWeight="800"
        letterSpacing="-0.5"
      >
        S&amp;P
      </text>
    </svg>
  );
}
