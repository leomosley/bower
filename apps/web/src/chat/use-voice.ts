import { useEffect, useRef, useState } from "react";
import { showNotice } from "../app/notices.ts";

type Voice =
  | { readonly step: "idle" }
  | { readonly step: "recording"; readonly since: number }
  | { readonly step: "reading" };

const readSpeech = async (recording: Blob): Promise<string> => {
  const response = await fetch("/api/speech", { method: "POST", body: recording });
  const result: { text?: string; message?: string } = await response.json();
  if (!response.ok) {
    throw new Error(result.message ?? "Your recording could not be turned into text");
  }
  return result.text ?? "";
};

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : "The microphone could not be used";

export const useVoice = (onWords: (words: string) => void) => {
  const [voice, setVoice] = useState<Voice>({ step: "idle" });
  const recorder = useRef<MediaRecorder | null>(null);

  const release = () => {
    recorder.current?.stream.getTracks().forEach((track) => track.stop());
    recorder.current = null;
  };
  useEffect(() => release, []);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const made = new MediaRecorder(stream);
      recorder.current = made;
      made.start();
      setVoice({ step: "recording", since: Date.now() });
    } catch (error) {
      showNotice(messageOf(error));
    }
  };

  const discard = () => {
    release();
    setVoice({ step: "idle" });
  };

  const finish = async () => {
    const made = recorder.current;
    if (!made) {
      return;
    }
    const recorded = new Promise<Blob>((resolve) => {
      made.addEventListener("dataavailable", ({ data }) => resolve(data), { once: true });
    });
    made.stop();
    release();
    setVoice({ step: "reading" });
    try {
      onWords(await readSpeech(await recorded));
    } catch (error) {
      showNotice(messageOf(error));
    }
    setVoice({ step: "idle" });
  };

  return { voice, start, finish, discard };
};
