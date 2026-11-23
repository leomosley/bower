import { useEffect, useRef, useState } from "react";
import { slotAtTime, type TimelineSlot } from "~/lib/timeline";

export function usePlaylistPlayer(slots: readonly TimelineSlot[]) {
  const audio = useRef<HTMLAudioElement>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const duration = slots.at(-1)?.end ?? 0;
  const active = slotAtTime(slots, Math.min(time, duration));
  const pendingSeek = useRef(0);
  const sourceKey = `${active?.position}:${active?.song.audioUrl}`;
  const timelineKey = slots
    .map((slot) => `${slot.position}:${slot.song.id}:${slot.end - slot.start}`)
    .join(",");

  useEffect(() => {
    setPlaying(false);
    setTime(0);
    pendingSeek.current = 0;
    if (audio.current) {
      audio.current.pause();
      audio.current.currentTime = 0;
    }
  }, [timelineKey]);

  function seek(value: number) {
    const next = Math.max(0, Math.min(duration, value));
    const target = slotAtTime(slots, next);
    pendingSeek.current = target ? next - target.start : 0;
    if (target?.position === active?.position && audio.current) {
      audio.current.currentTime = pendingSeek.current;
    }
    setTime(next);
    setError(null);
  }

  function toggle() {
    if (!duration) {
      return;
    }
    if (time >= duration) {
      seek(0);
    }
    setError(null);
    setPlaying((value) => !value);
  }

  function previous() {
    const index = slots.findIndex((slot) => slot.position === active?.position);
    seek(slots[Math.max(0, index - 1)]?.start ?? 0);
  }
  function next() {
    const index = slots.findIndex((slot) => slot.position === active?.position);
    seek(slots[index + 1]?.start ?? duration);
  }

  useEffect(() => {
    const element = audio.current;
    if (!element) {
      return;
    }
    let cancelled = false;
    if (playing) {
      void element.play().catch(() => {
        if (!cancelled) {
          setPlaying(false);
          setError("Playback could not start. Try playing again.");
        }
      });
    } else {
      element.pause();
    }
    return () => {
      cancelled = true;
      element.pause();
    };
  }, [playing, sourceKey]);

  useEffect(() => {
    if (time > duration) {
      seek(duration);
    }
    if (!duration) {
      setPlaying(false);
    }
  }, [duration]);

  return {
    audio,
    time: Math.min(time, duration),
    playing,
    muted,
    error,
    active,
    duration,
    seek,
    toggle,
    previous,
    next,
    toggleMute: () => setMuted((value) => !value),
    audioProps: {
      src: active?.song.audioUrl ?? undefined,
      muted,
      preload: "metadata" as const,
      onLoadedMetadata: () => {
        if (audio.current) {
          audio.current.currentTime = pendingSeek.current;
        }
      },
      onTimeUpdate: () => {
        if (audio.current && active) {
          setTime(
            Math.min(
              active.end - (active.position === slots.at(-1)?.position ? 0 : 0.001),
              active.start + audio.current.currentTime
            )
          );
        }
      },
      onEnded: () => {
        const index = slots.findIndex((slot) => slot.position === active?.position);
        const following = slots[index + 1];
        pendingSeek.current = 0;
        if (following) {
          setTime(following.start);
        } else {
          setTime(duration);
          setPlaying(false);
        }
      },
      onError: () => {
        setPlaying(false);
        setError("Could not play this audio file. Check the download and try again.");
      },
    },
  };
}
