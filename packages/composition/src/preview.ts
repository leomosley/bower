import type { Clip, ClipChange, EffectDefinition } from "@b0wer/contracts";

export type ToPreview =
  | { readonly type: "sync"; readonly clips: ReadonlyArray<Clip> }
  | { readonly type: "select"; readonly id: string | null }
  | { readonly type: "view"; readonly scale: number };

export type FromPreview =
  | { readonly type: "loaded"; readonly effects: ReadonlyArray<EffectDefinition> }
  | { readonly type: "pick"; readonly id: string | null }
  | { readonly type: "change"; readonly id: string; readonly change: ClipChange }
  | { readonly type: "problem"; readonly message: string };

export const previewSource = "bower-preview";
export const editorSource = "bower-editor";
