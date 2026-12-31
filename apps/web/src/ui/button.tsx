import type { ButtonHTMLAttributes } from "react";
import { joinClasses } from "./classes.ts";

const variants = {
  primary:
    "border-transparent bg-accent text-on-accent enabled:hover:bg-accent-hover disabled:border-line disabled:bg-raised disabled:text-quiet",
  finish:
    "border-transparent bg-finish text-on-finish enabled:hover:bg-finish-hover disabled:border-line disabled:bg-raised disabled:text-quiet",
  outline: "border-line bg-raised enabled:hover:bg-hover disabled:text-dim",
  plain: "border-transparent enabled:hover:bg-hover aria-expanded:bg-selected disabled:text-dim",
  subtle:
    "border-transparent text-quiet enabled:hover:bg-hover enabled:hover:text-ink aria-expanded:text-ink disabled:text-dim",
  art: "border-transparent text-on-art enabled:hover:bg-art-hover",
} as const;

const sizes = {
  regular: "h-8 rounded-lg px-3",
  small: "h-7 rounded-lg px-2",
  control: "h-6 rounded-md px-2 text-xs font-normal",
  icon: "size-7 rounded-lg",
  tiny: "size-6 rounded-md",
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export const buttonClasses = (
  variant: ButtonVariant = "outline",
  size: ButtonSize = "regular",
  className?: string
): string =>
  joinClasses(
    "inline-flex shrink-0 items-center justify-center gap-2 border font-medium whitespace-nowrap transition-colors",
    variants[variant],
    sizes[size],
    className
  );

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

export function LinkButton({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={joinClasses("underline underline-offset-[3px] hover:text-ink", className)}
      {...props}
    />
  );
}
