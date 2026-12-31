export type NumberFormat = "plain" | "percent" | "degrees" | "seconds" | "times";

const formats: Readonly<Record<NumberFormat, { readonly scale: number; readonly suffix: string }>> =
  {
    plain: { scale: 1, suffix: "" },
    percent: { scale: 100, suffix: "%" },
    degrees: { scale: 1, suffix: "°" },
    seconds: { scale: 1, suffix: "s" },
    times: { scale: 1, suffix: "x" },
  };

export const shownNumber = (value: number, format: NumberFormat): string => {
  const { scale, suffix } = formats[format];
  return `${Math.round(value * scale * 100) / 100}${suffix}`;
};

export const readNumber = (typed: string, format: NumberFormat): number | null => {
  const value = Number.parseFloat(typed);
  return Number.isFinite(value) ? value / formats[format].scale : null;
};
