import { X } from "lucide-react";
import { call } from "../app/rpc.ts";
import { Button } from "../ui/button.tsx";
import { IconButton } from "../ui/icon-button.tsx";
import { Wordmark } from "../ui/logo.tsx";

export function Onboarding() {
  const finish = () => call((client) => client.FinishOnboarding());
  return (
    <main className="grid h-full place-items-center p-6">
      <div className="relative grid w-[min(24rem,100%)] justify-items-center gap-4 rounded-2xl border border-line px-8 pt-10 pb-8 text-center">
        <IconButton icon={X} label="Close" className="absolute top-2 right-2" onClick={finish} />
        <div className="size-32 bg-feather bg-contain [image-rendering:pixelated]" />
        <h1 aria-label="bower">
          <Wordmark className="h-5.5" />
        </h1>
        <p>An agent first video editing and distribution platform.</p>
        <Button variant="primary" onClick={finish}>
          Get started
        </Button>
      </div>
    </main>
  );
}
