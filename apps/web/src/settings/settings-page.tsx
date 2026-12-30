import { Link, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { Bot, type LucideIcon, Palette } from "lucide-react";
import type { ComponentType } from "react";
import { Home } from "../home/home.tsx";
import { Modal, ModalHeader } from "../ui/modal.tsx";
import { AgentSettings } from "./agent-settings.tsx";
import { AppearanceSettings } from "./appearance-settings.tsx";

type SettingsSection = "agents" | "appearance";

const sections: Readonly<
  Record<SettingsSection, { title: string; icon: LucideIcon; Content: ComponentType }>
> = {
  agents: { title: "Agents", icon: Bot, Content: AgentSettings },
  appearance: { title: "Appearance", icon: Palette, Content: AppearanceSettings },
};

const sectionIds: ReadonlyArray<SettingsSection> = ["agents", "appearance"];

export function SettingsPage({ section }: { section: SettingsSection }) {
  const { title, Content } = sections[section];
  const { history } = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  const close = () => (canGoBack ? history.back() : void navigate({ to: "/" }));
  return (
    <>
      <Home />
      <Modal
        open
        onClose={close}
        surface="floating"
        className="h-[min(34rem,calc(100%-2rem))] w-[min(54.5rem,calc(100%-2rem))]"
      >
        <nav
          aria-label="Settings sections"
          className="flex w-44 shrink-0 flex-col gap-px border-r border-line p-2"
        >
          {sectionIds.map((id) => {
            const { title: name, icon: Icon } = sections[id];
            return (
              <Link
                key={id}
                to={`/settings/${id}`}
                replace
                className="flex h-8 items-center gap-2 rounded-md px-2 font-medium transition-colors hover:bg-selected aria-[current=page]:bg-selected"
              >
                <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                {name}
              </Link>
            );
          })}
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          <ModalHeader title={title} />
          <div className="min-h-0 flex-1 overflow-auto">
            <Content />
          </div>
        </div>
      </Modal>
    </>
  );
}
