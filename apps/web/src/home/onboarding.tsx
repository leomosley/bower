import { X } from "lucide-react";
import { call } from "../app/rpc.ts";
import { Button } from "../ui/button.tsx";
import { IconButton } from "../ui/icon-button.tsx";

export function Onboarding() {
  const finish = () => call((client) => client.FinishOnboarding());
  return (
    <main className="grid h-full place-items-center p-6">
      <div className="relative grid w-[min(24rem,100%)] justify-items-center gap-4 rounded-2xl border border-line px-8 pt-10 pb-8 text-center">
        <IconButton icon={X} label="Close" className="absolute top-2 right-2" onClick={finish} />
        <div role="img" aria-label="bower" className="text-7xl leading-none font-semibold">
          b
        </div>
        <h1 className="text-base font-medium">bower</h1>
        <p>An agent first video editing and distribution platform.</p>
        <Button variant="primary" onClick={finish}>
          Get started
        </Button>
      </div>
    </main>
  );
}
