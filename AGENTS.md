# bower

Read [spec.md](spec.md), [ux.html](ux.html) and [ui.html](ui.html) first. Keep them up to date.

- Ask before any design choice they don't cover.
- Unsure how to build something? Follow the [T3 Code](https://github.com/pingdotgg/t3code) codebase.
- Name files and folders in kebab-case, such as `media-store.tsx` and `use-voice.ts`. Only names a tool requires are exempt, such as `README.md`, `__root.tsx`, `$projectId` and `routeTree.gen.ts`.
- Colours, dialog sizes and other shared values are variables in `apps/web/src/styles.css`, used through Tailwind names such as `bg-dialog`. Add a variable instead of a raw value in a class.
- No greys and no Inter in the UI. No shadcn.
- Don't set up or test speech on Leo's machine.
- HyperFrames hides videos while exporting and draws its own frames. Effects must draw from those.
- Untested: speech, file picker, Claude install and sign-in, macOS, Windows.
