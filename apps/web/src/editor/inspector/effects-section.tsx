import type { EffectSamples } from "@b0wer/composition/preview";
import type { EffectDefinition, EffectUse, Preset } from "@b0wer/contracts";
import { useEffect, useMemo, useState } from "react";
import { useShell } from "../../app/shell.ts";
import { useStore } from "../../app/store.ts";
import { useSession } from "../session.ts";
import { EffectCard } from "./effect-card.tsx";
import { type EffectChoice, EffectGallery } from "./effect-gallery.tsx";
import { Section } from "./fields.tsx";
import type { ClipEditing } from "./use-clip-draft.ts";

const newId = (): string => crypto.randomUUID().slice(0, 8);

const choiceOf = ({ id, name, settings }: EffectDefinition): EffectChoice => ({
  name,
  use: {
    id,
    effect: id,
    enabled: true,
    settings: Object.fromEntries(
      Object.entries(settings).map(([setting, details]) => [setting, details.default])
    ),
  },
});

const savedChoices = (presets: ReadonlyArray<Preset>): ReadonlyArray<EffectChoice> =>
  presets.flatMap(({ id, name, content }) =>
    content._tag === "Effect" ? [{ name, use: { ...content.effect, id, enabled: true } }] : []
  );

const noPictures: EffectSamples = {};

const useEffectChoices = (clipId: string) => {
  const session = useSession();
  const definitions = useStore(session.effects, (effects) => effects);
  const samples = useStore(session.samples, (value) => value);
  const presets = useShell((shell) => shell.presets);
  const builtIn = useMemo(() => definitions.map(choiceOf), [definitions]);
  const saved = useMemo(() => savedChoices(presets), [presets]);
  useEffect(() => {
    session.post({
      type: "sample",
      id: clipId,
      uses: [...builtIn, ...saved].map(({ use }) => use),
    });
  }, [session, clipId, builtIn, saved]);
  return {
    definitions,
    builtIn,
    saved,
    pictures: samples.clipId === clipId ? samples.pictures : noPictures,
  };
};

export function EffectsSection({
  editing: { clip, show, change, commit },
}: {
  editing: ClipEditing;
}) {
  const { id: clipId, effects } = clip;
  const { definitions, builtIn, saved, pictures } = useEffectChoices(clipId);
  const [openId, setOpenId] = useState(effects.at(-1)?.id ?? null);
  const replaced = (next: EffectUse) => effects.map((use) => (use.id === next.id ? next : use));
  const raised = (index: number) => {
    const moved = effects[index];
    const without = effects.filter((_, other) => other !== index);
    return moved ? without.toSpliced(index - 1, 0, moved) : effects;
  };
  const gallery = {
    pictures,
    onTry: (use: EffectUse) => show({ effects: [...effects, use] }),
    onLeave: () => show({ effects }),
    onAdd: (use: EffectUse) => {
      const added = { ...use, id: newId() };
      setOpenId(added.id);
      commit({ effects: [...effects, added] });
    },
  };
  return (
    <>
      {effects.length > 0 ? (
        <Section title="On this clip">
          <ul className="grid gap-1.5">
            {effects.map((use, index) => (
              <EffectCard
                key={use.id}
                use={use}
                definition={definitions.find(({ id }) => id === use.effect)}
                clip={clip}
                picture={pictures[use.effect]}
                isFirst={index === 0}
                isOpen={use.id === openId}
                onOpen={() => setOpenId(use.id === openId ? null : use.id)}
                onChange={(next) => change({ effects: replaced(next) })}
                onCommit={(next) => commit({ effects: replaced(next) })}
                onRaise={() => commit({ effects: raised(index) })}
                onRemove={() => commit({ effects: effects.filter(({ id }) => id !== use.id) })}
              />
            ))}
          </ul>
        </Section>
      ) : null}
      {saved.length > 0 ? (
        <Section title="Saved by you">
          <EffectGallery label="Saved effects" choices={saved} {...gallery} />
        </Section>
      ) : null}
      <Section title="Add an effect">
        <EffectGallery label="Effects" choices={builtIn} {...gallery} />
      </Section>
    </>
  );
}
