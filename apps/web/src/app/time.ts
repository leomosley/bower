import { useEffect, useState } from "react";

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

export const ageLabel = (since: number, now: number): string => {
  const age = now - since;
  if (age < minute) {
    return "now";
  }
  if (age < hour) {
    return `${Math.floor(age / minute)}m`;
  }
  if (age < day) {
    return `${Math.floor(age / hour)}h`;
  }
  return `${Math.floor(age / day)}d`;
};

export const durationLabel = (milliseconds: number): string => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes}m ${seconds % 60}s` : `${Math.floor(minutes / 60)}h`;
};

export const useNow = (every: number): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
};
