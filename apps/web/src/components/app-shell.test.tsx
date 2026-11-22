import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AppShell } from "~/components/app-shell";
import { Route } from "~/routes/index";

const PlaylistEditor = Route.options.component!;

test("renders playlist navigation without inventing playlist entries", () => {
  const html = renderToStaticMarkup(
    <AppShell>
      <PlaylistEditor />
    </AppShell>
  );
  expect(html).toContain("b0wer");
  expect(html).toContain('<nav aria-label="Playlists"></nav>');
  expect(html).toContain("Toggle Sidebar");
});

test("leaves the editor pane empty", () => {
  const html = renderToStaticMarkup(
    <AppShell>
      <PlaylistEditor />
    </AppShell>
  );
  expect(html).toMatch(/<main[^>]*aria-label="Playlist editor"[^>]*><\/main>/);
});
