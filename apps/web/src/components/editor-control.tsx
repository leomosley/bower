import type { ComponentProps, ReactElement } from "react";
import { Button } from "~/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";

export function EditorHint({
  children,
  label,
  shortcut,
}: {
  children: ReactElement;
  label: string;
  shortcut: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent>
        {label}
        <span className="ml-2 opacity-60">{shortcut}</span>
      </TooltipContent>
    </Tooltip>
  );
}

export function EditorControl({
  label,
  shortcut,
  ...props
}: ComponentProps<typeof Button> & { label: string; shortcut?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={label} {...props} />}
      />
      <TooltipContent>
        {label}
        {shortcut && <span className="ml-2 opacity-60">{shortcut}</span>}
      </TooltipContent>
    </Tooltip>
  );
}
