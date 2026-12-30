import { useId } from "react";

const twigs = Array.from({ length: 22 }, (_, index) => {
  const foot = 150 + index * 0.9;
  const top = 8 + ((index * 5) % 9) * 2;
  const lean = 7 + ((index * 7) % 5) * 2.2;
  return `M${foot} 53Q${foot - 3} ${top + 16} ${foot + lean} ${top}`;
});

const berries = [
  { x: 108, y: 50, radius: 1.8 },
  { x: 134, y: 52, radius: 1.5 },
  { x: 141, y: 48.5, radius: 2 },
  { x: 183, y: 50, radius: 2.2 },
  { x: 189, y: 52, radius: 1.6 },
  { x: 230, y: 49.5, radius: 2 },
  { x: 247, y: 52, radius: 1.7 },
] as const;

const caps = [
  { x: 176, y: 52, radius: 2.6 },
  { x: 238, y: 51.5, radius: 2.8 },
] as const;

const lights = [
  { x: 24, y: 6, radius: 16 },
  { x: 92, y: 20, radius: 9 },
  { x: 130, y: 4, radius: 12 },
  { x: 236, y: 12, radius: 18 },
] as const;

function Wall() {
  return (
    <g fill="none" strokeLinecap="round" strokeWidth="0.8">
      {twigs.map((path, index) => (
        <path
          key={path}
          d={path}
          className={index % 3 !== 0 ? "stroke-art-twig" : "stroke-art-twig-lit"}
        />
      ))}
    </g>
  );
}

function Treasures() {
  return (
    <>
      {berries.map(({ x, y, radius }) => (
        <circle key={x} cx={x} cy={y} r={radius} className="fill-art-treasure" />
      ))}
      {caps.map(({ x, y, radius }) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={radius}
          strokeWidth="1"
          className="fill-art-treasure stroke-art-treasure-lit"
        />
      ))}
    </>
  );
}

function Bowerbird() {
  return (
    <g transform="translate(106 23)">
      <path
        d="M16.5 19.5L15.5 27.5M20 19L20 27.5M13.5 27.5H17.5M18 27.5H22"
        strokeLinecap="round"
        className="stroke-art-bird-lit"
      />
      <path
        d="M0 23L2.5 18C7 15.5 10.5 10.5 15.5 7.8C17 4 20 2 23.4 2.2C26 2.4 27.8 4 28.3 6L32.6 7.8L28.2 9.2C28 13 26 17.5 21 19.6C16.5 21.4 11 20.6 8 20.4Z"
        className="fill-art-bird"
      />
      <path
        d="M4.5 18.4C9 16.5 12 12 17.5 10.4C20 11 20.5 13.5 18.5 15.6C15 18.6 9.5 18.8 4.5 18.4Z"
        className="fill-art-bird-lit"
      />
      <circle cx="25" cy="5.9" r="1.1" className="fill-art-eye" />
      <circle cx="33.6" cy="8.4" r="1.9" className="fill-art-treasure-lit" />
    </g>
  );
}

export function BowerArt() {
  const id = useId();
  const skyId = `${id}-sky`;
  const lightId = `${id}-light`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 256 80"
      preserveAspectRatio="xMinYMin slice"
      className="pointer-events-none absolute inset-x-0 top-0 h-20 w-full mask-b-from-55% mask-b-to-95%"
    >
      <defs>
        <linearGradient id={skyId} x1="0" y1="0" x2="1" y2="0.6">
          <stop className="[stop-color:var(--art-deep)]" />
          <stop offset="0.55" className="[stop-color:var(--art-mid)]" />
          <stop offset="1" className="[stop-color:var(--art-bright)]" />
        </linearGradient>
        <radialGradient id={lightId}>
          <stop stopOpacity="0.4" className="[stop-color:var(--art-light)]" />
          <stop offset="1" stopOpacity="0" className="[stop-color:var(--art-light)]" />
        </radialGradient>
      </defs>
      <rect width="256" height="80" fill={`url(#${skyId})`} />
      {lights.map(({ x, y, radius }) => (
        <circle key={x} cx={x} cy={y} r={radius} fill={`url(#${lightId})`} />
      ))}
      <Wall />
      <g transform="matrix(-1 0 0 1 366 0)">
        <Wall />
      </g>
      <Treasures />
      <Bowerbird />
    </svg>
  );
}
