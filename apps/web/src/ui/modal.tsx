import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { buttonClasses } from "./button.tsx";
import { joinClasses } from "./classes.ts";

const surfaces = {
  background: "bg-background",
  floating: "bg-floating",
} as const;

export function ModalHeader({ title }: { title: string }) {
  return (
    <header className="flex h-13 shrink-0 items-center justify-between gap-4 border-b border-line pr-2 pl-5">
      <DialogTitle className="truncate text-base font-medium">{title}</DialogTitle>
      <DialogClose aria-label="Close" className={buttonClasses("plain", "icon")}>
        <X size={16} strokeWidth={1.75} aria-hidden="true" />
      </DialogClose>
    </header>
  );
}

export function Modal({
  open,
  onClose,
  surface = "background",
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  surface?: keyof typeof surfaces;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogBackdrop className="fixed inset-0 bg-black/65" />
      <DialogContent
        className={joinClasses(
          "fixed inset-0 m-auto flex overflow-hidden rounded-2xl border border-edge p-0 text-ink outline-none backdrop:bg-transparent",
          surfaces[surface],
          className
        )}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}
