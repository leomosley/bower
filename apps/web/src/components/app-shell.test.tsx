import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AppShell } from "~/components/app-shell";
import { Route } from "~/routes/index";
import { WorkspaceProvider } from "~/components/workspace";

const PlaylistEditor = Route.options.component!;

test("keeps setup in the main content and disables sidebar buttons", () => {
  const html = renderToStaticMarkup(
    <WorkspaceProvider initialSetting={{ mediaLocation: null }}>
      <AppShell>
        <PlaylistEditor />
      </AppShell>
    </WorkspaceProvider>
  );
  expect(html).toContain("Choose your media location");
  const sidebar = html.slice(0, html.indexOf('<main aria-label="Settings"'));
  const buttons = Array.from(sidebar.matchAll(/<button\b[^>]*>/g), (match) => match[0]);
  expect(buttons.length).toBeGreaterThan(0);
  expect(buttons.every((button) => button.includes('disabled=""'))).toBe(true);
});
