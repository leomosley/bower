import { X } from "lucide-react";
import { call } from "../app/rpc.ts";
import { DotCanvas } from "../dots/dot-canvas.tsx";
import { drawDrift } from "../dots/drift.ts";
import { drawFeather } from "../dots/feather.ts";
import { Button } from "../ui/button.tsx";
import { IconButton } from "../ui/icon-button.tsx";
import { Wordmark } from "../ui/logo.tsx";

export function Onboarding() {
  const finish = () => call((client) => client.FinishOnboarding());
  return (
    <main className="relative grid h-full place-items-center overflow-hidden p-6">
      <DotCanvas scene={drawDrift} framesPerSecond={15} className="absolute inset-0 size-full" />
      <IconButton
        icon={X}
        label="Close"
        className="absolute top-3 right-3 bg-background"
        onClick={finish}
      />
      <div className="relative grid justify-items-center text-center">
        <DotCanvas scene={drawFeather} className="size-72" />
        <div className="grid justify-items-center transition duration-700 ease-out motion-safe:delay-500 motion-safe:starting:translate-y-2 motion-safe:starting:opacity-0">
          <h1 aria-label="bower" className="mt-6">
            <Wordmark className="h-11" />
          </h1>
          <p className="mt-5 text-base text-quiet">
            An agent first video editing and distribution platform.
          </p>
          <Button variant="primary" className="mt-8" onClick={finish}>
            Get started
          </Button>
        </div>
      </div>
    </main>
  );
}
