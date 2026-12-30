const twigsPerLayer = 80;
const arch = { x: 172, y: 92, stretch: 0.8 };

const layers = [
  { color: "stroke-art-mid", opacity: 0.9 },
  { color: "stroke-art-bright", opacity: 0.45 },
  { color: "stroke-art-violet", opacity: 0.55 },
  { color: "stroke-art-bright", opacity: 0.9 },
  { color: "stroke-art-spark", opacity: 0.4 },
  { color: "stroke-art-spark", opacity: 0.75 },
] as const;

const scatter = (seed: number): number => {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
};

const twigPath = (seed: number): string => {
  const x = scatter(seed) * 270 - 7;
  const y = scatter(seed + 0.31) * 80;
  const drift = (scatter(seed + 0.47) - 0.5) * 0.35;
  const angle = Math.atan2((y - arch.y) / arch.stretch, x - arch.x) + Math.PI / 2 + drift;
  const reach = 2.5 + scatter(seed + 0.73) * 5;
  const across = Math.cos(angle) * reach;
  const down = Math.sin(angle) * reach;
  return `M${(x - across).toFixed(1)} ${(y - down).toFixed(1)}l${(across * 2).toFixed(1)} ${(down * 2).toFixed(1)}`;
};

const twigLayers = layers.map((layer, index) => ({
  ...layer,
  path: Array.from({ length: twigsPerLayer }, (_, twig) =>
    twigPath(index * twigsPerLayer + twig)
  ).join(""),
}));

export function BowerArt() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-20 overflow-hidden bg-art mask-b-from-40% mask-b-to-95%"
    >
      <svg
        viewBox="0 0 256 80"
        preserveAspectRatio="xMaxYMin slice"
        strokeWidth="1.1"
        strokeLinecap="round"
        className="size-full mask-l-from-40% mask-l-to-80%"
      >
        {twigLayers.map(({ color, opacity, path }) => (
          <path key={path} d={path} strokeOpacity={opacity} className={color} />
        ))}
      </svg>
    </div>
  );
}
