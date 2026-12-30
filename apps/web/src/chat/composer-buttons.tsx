import { LoaderCircle, Mic } from "lucide-react";
import { durationLabel, useNow } from "../app/time.ts";
import { buttonClasses } from "../ui/button.tsx";
import { IconButton } from "../ui/icon-button.tsx";
import type { useVoice } from "./use-voice.ts";

function RecordingTime({ since }: { since: number }) {
  const now = useNow(500);
  return <span className="tabular-nums">{durationLabel(now - since)}</span>;
}

export function VoiceButton({
  voice: { voice, start, finish },
}: {
  voice: ReturnType<typeof useVoice>;
}) {
  if (voice.step === "reading") {
    return (
      <span className="flex items-center gap-1.5 px-2 text-xs text-quiet">
        <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
        Reading your words
      </span>
    );
  }
  if (voice.step === "idle") {
    return <IconButton icon={Mic} label="Start voice input" onClick={start} />;
  }
  return (
    <button
      type="button"
      aria-label="Stop voice input"
      title="Stop voice input"
      onClick={finish}
      className={buttonClasses("plain", "control", "text-failed")}
    >
      <span className="size-2.5 rounded-[2px] bg-current" />
      <RecordingTime since={voice.since} />
    </button>
  );
}

const roundClasses =
  "grid size-8 shrink-0 place-items-center rounded-full bg-accent text-on-accent transition-colors disabled:bg-floating disabled:text-quiet";

export function SendButton({
  canSend,
  canStop,
  onStop,
}: {
  canSend: boolean;
  canStop: boolean;
  onStop: () => void;
}) {
  if (canStop && !canSend) {
    return (
      <button
        type="button"
        aria-label="Stop"
        title="Stop"
        className={roundClasses}
        onClick={onStop}
      >
        <span className="size-2.5 rounded-[2px] bg-current" />
      </button>
    );
  }
  return (
    <button
      type="submit"
      aria-label="Send"
      title="Send"
      disabled={!canSend}
      className={roundClasses}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
        <path
          d="M7 11.5V2.5M7 2.5L3 6.5M7 2.5L11 6.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
