import type { CSSProperties, ReactNode } from "react";
import { PlaylistSidebar } from "~/components/playlist-sidebar";
import { useWorkspace } from "~/components/workspace";
import { SidebarProvider, SidebarTrigger } from "~/components/ui/sidebar";
import { TooltipProvider } from "~/components/ui/tooltip";

export function AppShell({ children }: { children: ReactNode }) {
  const { ready } = useWorkspace();
  return (
    <TooltipProvider>
      <SidebarProvider
        className="h-svh overflow-hidden"
        style={{ "--sidebar-width": "18rem" } as CSSProperties}
      >
        <PlaylistSidebar />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center gap-1 px-2 md:hidden">
            <SidebarTrigger disabled={!ready} />
            <span className="text-sm font-medium">bower</span>
          </header>
          {children}
        </div>
      </SidebarProvider>
    </TooltipProvider>
  );
}
