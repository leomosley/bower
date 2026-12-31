import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";
import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "./button.tsx";

export function IconButton({
  icon: Icon,
  label,
  shortcut,
  variant = "plain",
  size = "icon",
  className,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "onSelect"> & {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  const iconSize = size === "tiny" ? 14 : 16;
  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        aria-label={label}
        className={buttonClasses(variant, size, className)}
        {...props}
      >
        <Icon size={iconSize} strokeWidth={1.75} aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent className="z-50 rounded-md border border-line bg-floating px-2 py-1 text-xs text-ink">
        {label}
        {shortcut ? <span className="ml-2 text-dim">{shortcut}</span> : null}
      </TooltipContent>
    </Tooltip>
  );
}
