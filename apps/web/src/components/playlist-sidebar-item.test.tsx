import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PlaylistSidebarItem } from "~/components/playlist-sidebar-item";
import { SidebarMenu, SidebarProvider } from "~/components/ui/sidebar";
import { TooltipProvider } from "~/components/ui/tooltip";

function renderItem(songCount: number, active = false) {
  return renderToStaticMarkup(
    <TooltipProvider>
      <SidebarProvider>
        <SidebarMenu>
          <PlaylistSidebarItem
            playlist={{
              id: "test",
              name: "A long playlist name that should remain accessible",
              songCount,
              createdAt: "2026-11-20T10:00:00.000Z",
              updatedAt: "2026-11-20T10:00:00.000Z",
            }}
            now={Date.parse("2026-11-20T10:04:00.000Z")}
            active={active}
            onSelect={() => undefined}
          />
        </SidebarMenu>
      </SidebarProvider>
    </TooltipProvider>
  );
}

test("renders the full accessible name, blank label and relative update time", () => {
  const html = renderItem(0);
  expect(html).toContain("Blank");
  expect(html).toContain('aria-label="A long playlist name that should remain accessible, Blank"');
  expect(html).toContain('dateTime="2026-11-20T10:00:00.000Z"');
  expect(html).toContain("4m</time>");
  expect(html).toContain("playlist-name-static block truncate");
  expect(html).toContain('class="playlist-name-scrolling" aria-hidden="true"');
});

test("renders song counts and the selected playlist state", () => {
  expect(renderItem(1)).toContain("1 song");
  const html = renderItem(12, true);
  expect(html).toContain("12 songs");
  expect(html).toContain('aria-current="true"');
  expect(html).toContain('data-active=""');
});
