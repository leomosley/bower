import type { Clip, ClipChange, EffectDefinition, EffectUse } from "@b0wer/contracts";

export type ToPreview =
  | { readonly type: "sync"; readonly clips: ReadonlyArray<Clip> }
  | { readonly type: "select"; readonly id: string | null }
  | { readonly type: "view"; readonly scale: number }
  | {
      readonly type: "sample";
      readonly id: string;
      readonly uses: ReadonlyArray<EffectUse>;
    };

export type EffectSamples = Readonly<Record<string, string>>;

export type FromPreview =
  | { readonly type: "loaded"; readonly effects: ReadonlyArray<EffectDefinition> }
  | { readonly type: "pick"; readonly id: string | null }
  | { readonly type: "change"; readonly id: string; readonly change: ClipChange }
  | { readonly type: "samples"; readonly id: string; readonly pictures: EffectSamples }
  | { readonly type: "problem"; readonly message: string };

export const previewSource = "bower-preview";
export const editorSource = "bower-editor";
