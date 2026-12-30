import type { Agent } from "@b0wer/contracts";
import { Check } from "lucide-react";
import { type ReactNode, useState } from "react";
import { call } from "../app/rpc.ts";
import { Button, buttonClasses, LinkButton } from "../ui/button.tsx";
import { joinClasses } from "../ui/classes.ts";
import { openSignIn } from "./open-sign-in.ts";

function Step({
  number,
  title,
  current,
  children,
}: {
  number: number;
  title: string;
  current: number;
  children: ReactNode;
}) {
  const isDone = number < current;
  const isCurrent = number === current;
  return (
    <li className={joinClasses("flex gap-3", number > current && "text-dim")}>
      <span
        className={joinClasses(
          "grid size-5 shrink-0 place-items-center rounded-full border text-xs",
          isDone ? "border-transparent text-ready" : "border-line",
          isCurrent && "bg-ink text-background"
        )}
      >
        {isDone ? <Check size={14} aria-hidden="true" /> : number}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        {isCurrent ? children : null}
      </div>
    </li>
  );
}

function Command({ children }: { children: string }) {
  return (
    <code className="mt-2 block rounded-md border border-line bg-floating px-3 py-2 text-xs select-all">
      {children}
    </code>
  );
}

function InstallStep({ agent: { phase, installCommand } }: { agent: Agent }) {
  const [isShown, setShown] = useState(false);
  const failure = phase._tag === "InstallFailed" ? phase.message : null;
  return (
    <>
      <p role={failure ? "alert" : undefined} className={failure ? "text-failed" : "text-quiet"}>
        {failure ?? "Installing…"}
      </p>
      <div className="mt-2 flex items-center gap-3">
        {failure ? (
          <Button variant="primary" onClick={() => call((client) => client.SetUpAgent())}>
            Try again
          </Button>
        ) : null}
        <LinkButton
          className="text-quiet"
          aria-expanded={isShown}
          onClick={() => setShown((shown) => !shown)}
        >
          {isShown ? "Hide command" : "Show command"}
        </LinkButton>
      </div>
      {isShown ? <Command>{installCommand}</Command> : null}
    </>
  );
}

type Other = "hidden" | "shown" | "terminal";

function SignInStep({ agent: { phase, signInCommand } }: { agent: Agent }) {
  const [other, setOther] = useState<Other>("hidden");
  const signingIn = phase._tag === "SigningIn" ? phase : null;
  const isOpened = signingIn !== null && signingIn.message === null;
  const explanation = isOpened
    ? "Finish signing in in your browser. This page updates when you are done."
    : "This opens claude.ai in a new tab. Sign in with your account, then come back here.";
  return (
    <>
      <p className="text-quiet">{explanation}</p>
      {signingIn?.message ? (
        <p role="alert" className="text-failed">
          {signingIn.message}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        {isOpened && signingIn.url ? (
          <a
            href={signingIn.url}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses("outline")}
          >
            Open again
          </a>
        ) : (
          <Button variant="primary" disabled={isOpened} onClick={() => openSignIn("claude")}>
            Open claude.ai
          </Button>
        )}
        {other === "hidden" ? (
          <LinkButton className="text-quiet" onClick={() => setOther("shown")}>
            Other ways to sign in
          </LinkButton>
        ) : (
          <>
            <Button onClick={() => openSignIn("console")}>Anthropic Console</Button>
            <Button onClick={() => setOther("terminal")}>Use a terminal</Button>
          </>
        )}
      </div>
      {other === "terminal" ? <Command>{signInCommand}</Command> : null}
    </>
  );
}

export function AgentSetup({ agent }: { agent: Agent }) {
  const { _tag: phase } = agent.phase;
  const current = phase === "Installing" || phase === "InstallFailed" ? 1 : 2;
  return (
    <ol className="grid gap-3 border-b border-line py-3 pr-4 pb-4 pl-12">
      <Step number={1} title={current > 1 ? "Installed" : "Install Claude Code"} current={current}>
        <InstallStep agent={agent} />
      </Step>
      <Step number={2} title="Sign in at claude.ai" current={current}>
        <SignInStep agent={agent} />
      </Step>
    </ol>
  );
}
