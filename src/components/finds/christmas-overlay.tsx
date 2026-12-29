import type { CSSProperties, ReactNode } from "react";

/**
 * Christmas "night" effect for the find detail (assigned from
 * /admin/special, effect key `christmas`). Two layers:
 *
 * 1. `ChristmasSky` — twinkling stars, rendered BEHIND the content inside
 *    the page's dark-blue night gradient (see DARK_TONE.night in the
 *    find-detail page).
 * 2. `ChristmasOverlay` — over the content: a garland of blinking lights
 *    along the top edge, falling snow, and slowly tumbling ornaments
 *    (gifts, tree, star, bell, clover bauble).
 *
 * Same rules as the other detail effects: pure CSS keyframes (no canvas,
 * no RAF), pointer-events:none, deterministic per-index specs so SSR
 * markup is stable, and `prefers-reduced-motion: reduce` freezes it all.
 * Inline SVG instead of emoji, which render differently on every OS.
 */

const ANIM_FALL = "ctyr-xmas-fall";
const ANIM_TWINKLE = "ctyr-xmas-twinkle";
const ANIM_BLINK = "ctyr-xmas-blink";

// ------------------------------------------------------------- ornaments

function GiftIcon(box: string, lid: string): ReactNode {
  return (
    <>
      <rect x={3.5} y={10} width={17} height={11} rx={1.5} fill={box} />
      <rect x={2.5} y={7} width={19} height={4} rx={1} fill={lid} />
      <rect x={10.75} y={7} width={2.5} height={14} fill="#fbbf24" />
      <ellipse cx={9} cy={5.6} rx={3} ry={1.8} fill="#fbbf24" transform="rotate(-25 9 5.6)" />
      <ellipse cx={15} cy={5.6} rx={3} ry={1.8} fill="#fbbf24" transform="rotate(25 15 5.6)" />
      <circle cx={12} cy={6.6} r={1.2} fill="#f59e0b" />
    </>
  );
}

const TreeIcon = (
  <>
    <polygon
      points="12,3 6,10 9,10 4.5,15 8.5,15 3.5,20 20.5,20 15.5,15 19.5,15 15,10 18,10"
      fill="#16a34a"
    />
    <rect x={10.5} y={20} width={3} height={2.5} fill="#92400e" />
    <polygon points="12,0.6 12.8,2.4 14.6,2.5 13.2,3.6 13.7,5.4 12,4.4 10.3,5.4 10.8,3.6 9.4,2.5 11.2,2.4" fill="#fbbf24" />
    <circle cx={10} cy={12.5} r={0.9} fill="#ef4444" />
    <circle cx={14.2} cy={13.5} r={0.9} fill="#fbbf24" />
    <circle cx={8.5} cy={17.6} r={0.9} fill="#fbbf24" />
    <circle cx={12.6} cy={17.2} r={0.9} fill="#ef4444" />
    <circle cx={16} cy={18.3} r={0.9} fill="#38bdf8" />
  </>
);

const StarIcon = (
  <>
    <polygon
      points="12,1.5 14.9,8.3 22.2,8.9 16.6,13.6 18.4,20.8 12,16.9 5.6,20.8 7.4,13.6 1.8,8.9 9.1,8.3"
      fill="#fbbf24"
    />
    <polygon
      points="12,5.5 13.6,9.6 18,9.9 14.6,12.7 15.7,17 12,14.7 8.3,17 9.4,12.7 6,9.9 10.4,9.6"
      fill="#fde68a"
    />
  </>
);

const BellIcon = (
  <>
    <path d="M12 4.5c-3.6 0-6 2.8-6 6.6v4.4L4 18.4h16l-2-2.9v-4.4c0-3.8-2.4-6.6-6-6.6z" fill="#f59e0b" />
    <path d="M9 7.6c.8-1 1.8-1.5 3-1.5" stroke="#fde68a" strokeWidth={1.2} strokeLinecap="round" fill="none" />
    <circle cx={12} cy={20} r={1.8} fill="#b45309" />
    <ellipse cx={9.4} cy={3.6} rx={2.6} ry={1.5} fill="#dc2626" transform="rotate(-20 9.4 3.6)" />
    <ellipse cx={14.6} cy={3.6} rx={2.6} ry={1.5} fill="#dc2626" transform="rotate(20 14.6 3.6)" />
    <circle cx={12} cy={4} r={1.1} fill="#b91c1c" />
  </>
);

/** The site's own clover on a red glass bauble — ties the effect to the
 *  collection. */
const CloverBaubleIcon = (
  <>
    <rect x={10} y={1.5} width={4} height={3} rx={0.6} fill="#fbbf24" />
    <circle cx={12} cy={14} r={9} fill="#b91c1c" />
    <ellipse cx={8.6} cy={10.4} rx={2.4} ry={1.4} fill="#fecaca" opacity={0.55} transform="rotate(-35 8.6 10.4)" />
    <g fill="#22c55e">
      <circle cx={12} cy={11.2} r={2.1} />
      <circle cx={9.2} cy={14} r={2.1} />
      <circle cx={14.8} cy={14} r={2.1} />
      <circle cx={12} cy={16.8} r={2.1} />
    </g>
    <circle cx={12} cy={14} r={1.1} fill="#166534" />
  </>
);

const ORNAMENTS: ReadonlyArray<ReactNode> = [
  GiftIcon("#dc2626", "#b91c1c"),
  TreeIcon,
  StarIcon,
  GiftIcon("#16a34a", "#15803d"),
  BellIcon,
  CloverBaubleIcon,
  GiftIcon("#2563eb", "#1d4ed8"),
];

// ----------------------------------------------------------------- specs

interface FallSpec {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
  sway: number;
  rotation: number;
  opacity: number;
}

const SNOW: ReadonlyArray<FallSpec> = Array.from({ length: 48 }, (_, i) => ({
  id: i,
  left: (i * 6151) % 100,
  size: 3 + (i % 4) * 1.5,
  duration: 9 + (i % 7) * 1.5,
  delay: -((i * 1.7) % 14),
  sway: ((i % 5) - 2) * 18,
  rotation: 0,
  opacity: 0.45 + (i % 5) * 0.11,
}));

const FALLING_ORNAMENTS: ReadonlyArray<FallSpec> = Array.from(
  { length: 14 },
  (_, i) => ({
    id: i,
    left: (i * 7919 + 13) % 96,
    size: 20 + (i % 3) * 6,
    duration: 16 + (i % 5) * 3,
    delay: -((i * 2.9) % 22),
    sway: ((i % 5) - 2) * 30,
    rotation: ((i % 3) - 1) * 40 + 20,
    opacity: 0.8 + (i % 3) * 0.08,
  }),
);

const STARS = Array.from({ length: 34 }, (_, i) => ({
  id: i,
  left: (i * 3571) % 100,
  top: (i * 2357) % 92,
  size: 1.5 + (i % 3),
  duration: 2.4 + (i % 5) * 0.7,
  delay: -((i * 0.9) % 4),
}));

const BULB_COLORS = ["#ef4444", "#fbbf24", "#22c55e", "#38bdf8"] as const;
const BULBS = 16;

function fallStyle(spec: FallSpec): CSSProperties {
  return {
    left: `${spec.left}%`,
    animationDuration: `${spec.duration}s`,
    animationDelay: `${spec.delay}s`,
    "--xmas-sway": `${spec.sway}px`,
    "--xmas-rot": `${spec.rotation}deg`,
    "--xmas-opacity": spec.opacity.toString(),
  } as CSSProperties;
}

const REDUCED_MOTION = `
  @media (prefers-reduced-motion: reduce) {
    .ctyr-xmas-anim { animation-play-state: paused !important; }
  }
`;

// ---------------------------------------------------------------- layers

/** Twinkling stars behind the content (inside the night gradient). */
export function ChristmasSky() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <style>{`
        @keyframes ${ANIM_TWINKLE} {
          0%, 100% { opacity: 0.25; transform: scale(0.8); }
          50%      { opacity: 1;    transform: scale(1.15); }
        }
        ${REDUCED_MOTION}
      `}</style>
      {STARS.map((s) => (
        <span
          key={s.id}
          className="ctyr-xmas-anim absolute rounded-full bg-white"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: s.size,
            height: s.size,
            boxShadow: "0 0 6px 1px rgba(255,255,255,0.6)",
            animation: `${ANIM_TWINKLE} ${s.duration}s ease-in-out ${s.delay}s infinite`,
          }}
        />
      ))}
    </div>
  );
}

/** Garland, snow and ornaments over the content. */
export function ChristmasOverlay() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <style>{`
        @keyframes ${ANIM_FALL} {
          0%   { transform: translate3d(0, -12vh, 0) rotate(0deg); opacity: 0; }
          6%   { opacity: var(--xmas-opacity, 0.8); }
          50%  { transform: translate3d(var(--xmas-sway, 0px), 50vh, 0) rotate(calc(var(--xmas-rot, 0deg) * 0.5)); }
          94%  { opacity: var(--xmas-opacity, 0.8); }
          100% { transform: translate3d(calc(var(--xmas-sway, 0px) * -0.6), 112vh, 0) rotate(var(--xmas-rot, 0deg)); opacity: 0; }
        }
        @keyframes ${ANIM_BLINK} {
          0%, 100% { opacity: 1;    filter: drop-shadow(0 0 5px currentColor); }
          50%      { opacity: 0.35; filter: none; }
        }
        .ctyr-xmas-fall {
          position: absolute;
          top: 0;
          will-change: transform, opacity;
          animation-name: ${ANIM_FALL};
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
        ${REDUCED_MOTION}
      `}</style>

      {/* Garland: a sagging wire with bulbs hanging off it. */}
      <svg
        className="absolute inset-x-0 top-0 h-8 w-full"
        viewBox="0 0 1000 32"
        preserveAspectRatio="none"
      >
        <path
          d="M0 4 Q 125 22 250 6 T 500 6 T 750 6 T 1000 4"
          stroke="#1f2937"
          strokeWidth={2}
          fill="none"
        />
      </svg>
      <div className="absolute inset-x-0 top-0 flex justify-around px-2">
        {Array.from({ length: BULBS }, (_, i) => {
          const color = BULB_COLORS[i % BULB_COLORS.length]!;
          // Follow the wire's sag: deeper between its four anchor points.
          const sag = Math.abs(Math.sin(((i + 0.5) / BULBS) * Math.PI * 4)) * 9;
          return (
            <span
              key={i}
              className="ctyr-xmas-anim block h-3 w-2 rounded-b-full rounded-t-sm"
              style={{
                marginTop: 6 + sag,
                backgroundColor: color,
                color,
                animation: `${ANIM_BLINK} ${1.6 + (i % 3) * 0.4}s ease-in-out ${-(i % 4) * 0.4}s infinite`,
              }}
            />
          );
        })}
      </div>

      {SNOW.map((f) => (
        <span
          key={`s${f.id}`}
          className="ctyr-xmas-fall ctyr-xmas-anim rounded-full bg-white"
          style={{
            ...fallStyle(f),
            width: f.size,
            height: f.size,
            boxShadow: "0 0 4px rgba(255,255,255,0.7)",
          }}
        />
      ))}

      {FALLING_ORNAMENTS.map((f) => (
        <span key={`o${f.id}`} className="ctyr-xmas-fall ctyr-xmas-anim" style={fallStyle(f)}>
          <svg width={f.size} height={f.size} viewBox="0 0 24 24" aria-hidden>
            {ORNAMENTS[f.id % ORNAMENTS.length]}
          </svg>
        </span>
      ))}
    </div>
  );
}
