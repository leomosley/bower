import { expect, test } from "bun:test";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { routeTree } from "~/routeTree.gen";

test("resolves playlist selection from direct URLs and history locations", async () => {
  const first = "11111111-1111-4111-8111-111111111111";
  const second = "22222222-2222-4222-8222-222222222222";
  const history = createMemoryHistory({ initialEntries: [`/playlist/${first}`] });
  async function selectedPlaylist() {
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: [history.location.href] }),
    });
    await router.load();
    return router.state.matches.at(-1)?.params;
  }
  expect(await selectedPlaylist()).toMatchObject({ playlistId: first });
  const router = createRouter({ routeTree, history });
  history.push(
    router.buildLocation({ to: "/playlist/$playlistId", params: { playlistId: second } }).href
  );
  expect(await selectedPlaylist()).toMatchObject({ playlistId: second });
  history.back();
  expect(await selectedPlaylist()).toMatchObject({ playlistId: first });
  history.forward();
  expect(await selectedPlaylist()).toMatchObject({ playlistId: second });
});
