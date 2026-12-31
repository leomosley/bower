import {
  createRootRoute,
  HeadContent,
  Navigate,
  Outlet,
  Scripts,
  useLocation,
} from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";
import { shell, startShell } from "~/app/shell.ts";
import { useStore } from "~/app/store.ts";
import { Sidebar } from "~/sidebar/sidebar.tsx";
import { useSidebar } from "~/sidebar/use-sidebar.ts";
import { Notices } from "~/ui/notices.tsx";
import appCss from "~/styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "bower" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
    ],
  }),
  notFoundComponent: () => (
    <main className="grid flex-1 place-items-center">
      <h1>Page not found</h1>
    </main>
  ),
  component: App,
  shellComponent: RootDocument,
});

function Welcome({ isWelcome }: { isWelcome: boolean }) {
  return isWelcome ? <Outlet /> : <Navigate to="/welcome" replace />;
}

function Workspace({ isWelcome }: { isWelcome: boolean }) {
  const [isOpen, toggle] = useSidebar();
  return isWelcome ? (
    <Navigate to="/" replace />
  ) : (
    <div className="flex h-full overflow-hidden">
      <Sidebar isOpen={isOpen} onToggle={toggle} />
      <Outlet />
    </div>
  );
}

function App() {
  useEffect(startShell, []);
  const isWelcome = useLocation({ select: ({ pathname }) => pathname === "/welcome" });
  const progress = useStore(shell, (value) => {
    if (!value) {
      return "loading";
    }
    return value.onboarded ? "ready" : "new";
  });
  return (
    <>
      {progress === "new" ? <Welcome isWelcome={isWelcome} /> : null}
      {progress === "ready" ? <Workspace isWelcome={isWelcome} /> : null}
      <Notices />
    </>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
