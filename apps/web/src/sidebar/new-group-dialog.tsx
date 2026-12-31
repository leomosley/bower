import { type FormEvent, useState } from "react";
import { Button } from "../ui/button.tsx";
import { Modal, ModalHeader } from "../ui/modal.tsx";

export function NewGroupDialog({
  open,
  onCreate,
  onClose,
}: {
  open: boolean;
  onCreate: (group: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const close = () => {
    setName("");
    onClose();
  };
  const create = (event: FormEvent) => {
    event.preventDefault();
    onCreate(name.trim());
    close();
  };
  return (
    <Modal open={open} onClose={close} className="h-fit w-dialog-small flex-col">
      <ModalHeader title="New group" />
      <form onSubmit={create} className="grid gap-4 p-5">
        <input
          autoFocus
          aria-label="Group name"
          placeholder="Group name"
          value={name}
          onChange={({ target }) => setName(target.value)}
          className="h-8 rounded-lg border border-line bg-field px-3 outline-none focus-visible:border-accent"
        />
        <Button type="submit" variant="primary" disabled={name.trim() === ""} className="ml-auto">
          Move here
        </Button>
      </form>
    </Modal>
  );
}
