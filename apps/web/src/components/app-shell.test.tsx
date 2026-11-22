import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AppShell } from "~/components/app-shell";
import { Route } from "~/routes/index";
import { WorkspaceProvider } from "~/components/workspace";
import { MediaSetup } from "~/components/media-setup";

const PlaylistEditor = Route.options.component!;

test("renders playlist navigation without inventing playlist entries", () => {
  const html = renderToStaticMarkup(
    <WorkspaceProvider initialSetting={{ mediaLocation: "/media" }}>
      <AppShell>
        <PlaylistEditor />
      </AppShell>
    </WorkspaceProvider>
  );
  expect(html).toContain("bower");
  expect(html).toContain('aria-label="Playlists"');
  expect(html).toContain('aria-label="Search playlists by name"');
  expect(html).toContain('aria-label="New playlist"');
  expect(html).toContain('aria-label="Sort oldest first"');
  expect(html).toContain('aria-label="Settings"');
  expect(html).not.toContain("Server connected");
  expect(html).toContain("Toggle Sidebar");
});

test("leaves the editor pane empty", () => {
  const html = renderToStaticMarkup(
    <WorkspaceProvider initialSetting={{ mediaLocation: "/media" }}>
      <AppShell>
        <PlaylistEditor />
      </AppShell>
    </WorkspaceProvider>
  );
  expect(html).toMatch(/<main[^>]*aria-label="Playlist editor"[^>]*><\/main>/);
});

test("keeps setup in the main content and disables sidebar buttons", () => {
  const html = renderToStaticMarkup(
    <WorkspaceProvider initialSetting={{ mediaLocation: null }}>
      <AppShell>
        <PlaylistEditor />
      </AppShell>
    </WorkspaceProvider>
  );
  expect(html).toContain("Choose your media location");
  expect(html).toContain('value="bower"');
  expect(html).toContain('aria-hidden="true">~/</span>');
  const sidebar = html.slice(0, html.indexOf('<main aria-label="Settings"'));
  const buttons = Array.from(sidebar.matchAll(/<button\b[^>]*>/g), (match) => match[0]);
  expect(buttons.length).toBeGreaterThan(0);
  expect(buttons.every((button) => button.includes('disabled=""'))).toBe(true);
});

test("offers only media location during setup", () => {
  const html = renderToStaticMarkup(<MediaSetup onComplete={() => undefined} />);
  expect(html).toContain("Media location");
  expect(html).not.toContain("YouTube");
  expect(html).not.toContain("SoundCloud");
  expect(html).toContain('role="combobox"');
  expect(html).not.toContain("<datalist");
  expect(html).toContain("has-[&gt;[data-align=inline-start]]:[&amp;&gt;input]:pl-0");
});

test("uses an icon-only create action and a transparent search variant", () => {
  const html = renderToStaticMarkup(
    <WorkspaceProvider initialSetting={{ mediaLocation: "/media" }}>
      <AppShell>
        <PlaylistEditor />
      </AppShell>
    </WorkspaceProvider>
  );
  expect(html).not.toContain(">New playlist</span>");
  expect(html).toContain('data-variant="ghost"');
  expect(html).toContain('aria-label="Checking server connection"');
});
