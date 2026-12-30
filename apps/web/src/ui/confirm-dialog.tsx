import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@ui-sdk/react/alert-dialog";
import { buttonClasses } from "./button.tsx";
import { dialogBackdropClasses, dialogClasses, joinClasses } from "./classes.ts";

export function ConfirmDialog({
  open,
  title,
  description,
  action,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <AlertDialogBackdrop className={dialogBackdropClasses} />
      <AlertDialogContent
        className={joinClasses(
          dialogClasses,
          "grid h-fit w-[min(26rem,calc(100%-2rem))] gap-2 p-5"
        )}
      >
        <AlertDialogTitle className="text-base font-medium">{title}</AlertDialogTitle>
        <AlertDialogDescription className="text-quiet">{description}</AlertDialogDescription>
        <div className="mt-3 flex justify-end gap-2">
          <AlertDialogClose className={buttonClasses("outline")}>Cancel</AlertDialogClose>
          <AlertDialogClose className={buttonClasses("primary")} onClick={onConfirm}>
            {action}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
