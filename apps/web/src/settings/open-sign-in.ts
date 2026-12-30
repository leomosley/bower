import type { SignInMethod } from "@b0wer/contracts";
import { tryCall } from "../app/rpc.ts";
import { shell } from "../app/shell.ts";
import { showNotice } from "../app/notices.ts";

const waitLimit = 20_000;

const signInUrl = (): Promise<string | null> =>
  new Promise((resolve) => {
    const finish = (url: string | null) => {
      clearTimeout(timer);
      stop();
      resolve(url);
    };
    const check = () => {
      const phase = shell.get()?.agents[0]?.phase;
      if (phase?._tag === "SigningIn" && phase.url) {
        finish(phase.url);
      }
    };
    const timer = setTimeout(() => finish(null), waitLimit);
    const stop = shell.subscribe(check);
  });

export const openSignIn = async (method: SignInMethod): Promise<void> => {
  const tab = window.open("about:blank", "_blank");
  const url = signInUrl();
  const started = await tryCall((client) => client.SignInAgent({ method }));
  const address = started.ok ? await url : null;
  if (!address) {
    tab?.close();
    showNotice(started.ok ? "Claude did not start signing in" : started.message);
    return;
  }
  if (tab) {
    tab.opener = null;
    tab.location.href = address;
  }
};
