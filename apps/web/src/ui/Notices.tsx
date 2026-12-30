import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { dismissNotice, notices } from "../app/notices.ts";
import { connection } from "../app/rpc.ts";
import { useStore } from "../app/store.ts";
import { buttonClasses } from "./Button.tsx";

export function Notices() {
  const shown = useStore(notices, (value) => value);
  const isLost = useStore(connection, (value) => value === "lost");
  const area = useRef<HTMLDivElement>(null);
  const isEmpty = shown.length === 0 && !isLost;
  useEffect(() => {
    area.current?.hidePopover();
    if (!isEmpty) {
      area.current?.showPopover();
    }
  }, [shown, isEmpty]);
  return (
    <div
      ref={area}
      role="status"
      popover="manual"
      className="inset-auto right-4 bottom-4 w-80 gap-2 bg-transparent text-ink open:grid"
    >
      {isLost ? (
        <p className="rounded-lg border border-edge bg-floating px-3 py-2">
          Lost the connection to bower. Trying again.
        </p>
      ) : null}
      {shown.map(({ id, message }) => (
        <div
          key={id}
          className="flex items-start gap-2 rounded-lg border border-edge bg-floating py-2 pr-1.5 pl-3"
        >
          <p className="min-w-0 flex-1 wrap-anywhere whitespace-pre-wrap">{message}</p>
          <button
            type="button"
            aria-label="Dismiss"
            className={buttonClasses("plain", "tiny")}
            onClick={() => dismissNotice(id)}
          >
            <X size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
