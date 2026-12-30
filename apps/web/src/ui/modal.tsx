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
import { dialogBackdropClasses, dialogClasses, joinClasses } from "./classes.ts";

export function ModalHeader({ title }: { title: string }) {
  return (
    <header className="flex h-dialog-header shrink-0 items-center justify-between gap-4 border-b border-line pr-2 pl-5">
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
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogBackdrop className={dialogBackdropClasses} />
      <DialogContent className={joinClasses(dialogClasses, "flex overflow-hidden p-0", className)}>
        {children}
      </DialogContent>
    </Dialog>
  );
}
