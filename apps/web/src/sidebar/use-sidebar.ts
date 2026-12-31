import { useState } from "react";

const sidebarKey = "bower-sidebar";

export const useSidebar = (): readonly [isOpen: boolean, toggle: () => void] => {
  const [isOpen, setOpen] = useState(() => localStorage.getItem(sidebarKey) !== "closed");
  const toggle = () => {
    localStorage.setItem(sidebarKey, isOpen ? "closed" : "open");
    setOpen(!isOpen);
  };
  return [isOpen, toggle];
};
