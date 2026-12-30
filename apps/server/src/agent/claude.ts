import { query } from "@anthropic-ai/claude-agent-sdk";
import {
  type Agent,
  type AgentModel,
  type AgentPhase,
  BowerError,
  type SignInMethod,
} from "@b0wer/contracts";
import { Context, Effect, Fiber, Layer, Option, Schedule, Schema } from "effect";
import { existsSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { Changes } from "../changes.ts";
import { lastLines, runCommand } from "../process.ts";
import { Settings } from "../settings.ts";

const isWindows = process.platform === "win32";

const installCommand = isWindows
  ? "irm https://claude.ai/install.ps1 | iex"
  : "curl -fsSL https://claude.ai/install.sh | bash";

const installer: readonly [string, ...ReadonlyArray<string>] = isWindows
  ? ["powershell", "-NoProfile", "-Command", installCommand]
  : ["bash", "-c", `set -o pipefail; ${installCommand}`];

const silentBrowser = isWindows ? "cmd /c rem" : "true";

const signInFlags: Readonly<Record<SignInMethod, string>> = {
  claude: "--claudeai",
  console: "--console",
};

const AuthStatus = Schema.fromJsonString(
  Schema.Struct({
    loggedIn: Schema.Boolean,
    email: Schema.optionalKey(Schema.NullOr(Schema.String)),
    authMethod: Schema.optionalKey(Schema.NullOr(Schema.String)),
  })
);
const decodeAuthStatus = Schema.decodeUnknownOption(AuthStatus);

const claudePath = (): string | null => {
  const installed = join(homedir(), ".local", "bin", isWindows ? "claude.exe" : "claude");
  return Bun.which("claude") ?? (existsSync(installed) ? installed : null);
};

const fallbackModels: ReadonlyArray<AgentModel> = [
  { id: "claude-opus-5-5", name: "Opus 5.5", description: "" },
  { id: "claude-sonnet-5-5", name: "Sonnet 5.5", description: "" },
  { id: "claude-haiku-5-5", name: "Haiku 5.5", description: "" },
  { id: "claude-fable-5-2", name: "Fable 5.2", description: "" },
];

const readModels = async (path: string): Promise<ReadonlyArray<AgentModel>> => {
  const finished = Promise.withResolvers<void>();
  const session = query({
    prompt: (async function* () {
      await finished.promise;
    })(),
    options: { pathToClaudeCodeExecutable: path, cwd: tmpdir(), settingSources: [] },
  });
  try {
    const models = await session.supportedModels();
    return models.map(({ value, displayName, description }) => ({
      id: value,
      name: displayName.replace(" (recommended)", ""),
      description,
    }));
  } finally {
    finished.resolve();
    session.close();
  }
};

export class Claude extends Context.Service<
  Claude,
  {
    readonly agent: () => Agent;
    readonly requirePath: Effect.Effect<string, BowerError>;
    readonly setUp: Effect.Effect<void>;
    readonly signIn: (method: SignInMethod) => Effect.Effect<void, BowerError>;
    readonly cancel: Effect.Effect<void>;
  }
>()("bower/Claude") {
  static readonly layer = Layer.effect(
    Claude,
    Effect.gen(function* () {
      const settings = yield* Settings;
      const { shellChanged } = yield* Changes;
      const scope = yield* Effect.scope;
      const current: {
        phase: AgentPhase;
        models: ReadonlyArray<AgentModel>;
        step: Fiber.Fiber<void> | null;
      } = { phase: { _tag: "Checking" }, models: fallbackModels, step: null };

      const setPhase = (phase: AgentPhase) =>
        Effect.suspend(() => {
          const isSame = JSON.stringify(phase) === JSON.stringify(current.phase);
          current.phase = phase;
          return isSame ? Effect.void : shellChanged;
        });

      const loadModels = Effect.fn("Claude.loadModels")(function* (path: string) {
        current.models = yield* Effect.tryPromise(() => readModels(path)).pipe(
          Effect.timeout("20 seconds"),
          Effect.orElseSucceed(() => fallbackModels)
        );
        yield* shellChanged;
      });

      const readStatus = Effect.fn("Claude.readStatus")(function* (path: string) {
        const { output } = yield* runCommand([path, "auth", "status"]);
        return Option.getOrNull(decodeAuthStatus(output.trim()));
      });

      const detect = Effect.gen(function* () {
        const path = claudePath();
        if (!path) {
          return yield* setPhase({ _tag: "NotSetUp", installed: false });
        }
        const status = yield* readStatus(path);
        if (!status?.loggedIn) {
          return yield* setPhase({ _tag: "NotSetUp", installed: true });
        }
        const version = yield* runCommand([path, "--version"]);
        const wasReady = current.phase._tag === "Ready";
        yield* setPhase({
          _tag: "Ready",
          version: version.output.trim().split(" ")[0] ?? "",
          account: status.email ?? status.authMethod ?? "Signed in",
        });
        if (!wasReady) {
          yield* loadModels(path).pipe(Effect.forkIn(scope));
        }
      }).pipe(Effect.catch(() => setPhase({ _tag: "NotSetUp", installed: claudePath() !== null })));

      const stopStep = Effect.suspend(() => {
        const { step } = current;
        current.step = null;
        return step ? Fiber.interrupt(step).pipe(Effect.asVoid) : Effect.void;
      });

      const runStep = Effect.fn("Claude.runStep")(function* (
        step: Effect.Effect<void, BowerError>
      ) {
        yield* stopStep;
        current.step = yield* step.pipe(
          Effect.catch(({ message }) => setPhase({ _tag: "InstallFailed", message })),
          Effect.forkIn(scope)
        );
      });

      const install = Effect.gen(function* () {
        yield* setPhase({ _tag: "Installing" });
        const { exitCode, output } = yield* runCommand(installer);
        if (exitCode !== 0 || !claudePath()) {
          return yield* new BowerError({
            message: lastLines(output) || "The installer did not finish",
          });
        }
        yield* detect;
      });

      const signingIn = Effect.fn("Claude.signingIn")(function* (
        path: string,
        method: SignInMethod
      ) {
        yield* setPhase({ _tag: "SigningIn", url: null, message: null });
        const context = yield* Effect.context<never>();
        const { exitCode, output } = yield* runCommand(
          [path, "auth", "login", signInFlags[method]],
          {
            env: { BROWSER: silentBrowser },
            onLine: (line) => {
              const url = /https:\/\/\S+/.exec(line)?.[0];
              if (url && current.phase._tag === "SigningIn") {
                Effect.runForkWith(context)(setPhase({ _tag: "SigningIn", url, message: null }));
              }
            },
          }
        );
        if (exitCode !== 0) {
          return yield* setPhase({
            _tag: "SigningIn",
            url: null,
            message:
              lastLines(output.replaceAll(/https:\/\/\S+/g, ""), 1) || "Signing in did not finish",
          });
        }
        yield* detect;
      });

      yield* detect.pipe(Effect.forkScoped);
      const noticeOutsideSetup = Effect.gen(function* () {
        const { phase } = current;
        const path = claudePath();
        if (!path || phase._tag === "Ready" || phase._tag === "Installing") {
          return;
        }
        const status = yield* readStatus(path);
        if (status?.loggedIn) {
          yield* stopStep;
          return yield* detect;
        }
        if (phase._tag !== "SigningIn") {
          yield* setPhase({ _tag: "NotSetUp", installed: true });
        }
      });
      yield* noticeOutsideSetup.pipe(
        Effect.ignore,
        Effect.repeat(Schedule.spaced("5 seconds")),
        Effect.forkScoped
      );

      return Claude.of({
        agent: () => ({
          id: "claude",
          name: "Claude",
          enabled: settings.read().agentEnabled,
          phase: current.phase,
          installCommand,
          signInCommand: "claude auth login",
          models: current.models,
        }),
        requirePath: Effect.suspend(() => {
          const path = claudePath();
          return path && current.phase._tag === "Ready" && settings.read().agentEnabled
            ? Effect.succeed(path)
            : Effect.fail(new BowerError({ message: "Connect an agent in settings first" }));
        }),
        setUp: Effect.suspend(() => runStep(claudePath() ? detect : install)),
        signIn: Effect.fn("Claude.signIn")(function* (method) {
          const path = claudePath();
          if (!path) {
            return yield* new BowerError({ message: "Install Claude Code first" });
          }
          yield* runStep(signingIn(path, method));
        }),
        cancel: stopStep.pipe(Effect.andThen(detect)),
      });
    })
  );
}
