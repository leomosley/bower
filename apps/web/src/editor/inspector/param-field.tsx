import {
  evaluateParam,
  isKeyed,
  isMusic,
  silence,
  withKey,
  withoutKey,
} from "@b0wer/composition/params";
import type { Ease, MusicBand, MusicParam, Param } from "@b0wer/contracts";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import { AudioLines, Diamond, type LucideIcon, Minus } from "lucide-react";
import { useStore } from "../../app/store.ts";
import { buttonClasses } from "../../ui/button.tsx";
import { joinClasses, menuClasses, menuItemClasses } from "../../ui/classes.ts";
import { useSession } from "../session.ts";
import { Field, NumberInput, type Range, RangeInput, SelectInput } from "./fields.tsx";

const bands: ReadonlyArray<{ readonly value: MusicBand; readonly name: string }> = [
  { value: "level", name: "Loudness" },
  { value: "bass", name: "Bass" },
  { value: "mid", name: "Middle" },
  { value: "treble", name: "Treble" },
  { value: "beat", name: "Beat" },
];

const eases: ReadonlyArray<{ readonly value: Ease; readonly name: string }> = [
  { value: "inOut", name: "Smooth" },
  { value: "linear", name: "Steady" },
  { value: "in", name: "Speed up" },
  { value: "out", name: "Slow down" },
  { value: "hold", name: "Jump" },
];

type Drive = "steady" | "keyed" | "music";

const drives: Readonly<Record<Drive, { name: string; icon: LucideIcon }>> = {
  steady: { name: "Stays the same", icon: Minus },
  keyed: { name: "Changes over time", icon: Diamond },
  music: { name: "Follows the music", icon: AudioLines },
};
const driveIds: ReadonlyArray<Drive> = ["steady", "keyed", "music"];

const driveOf = (param: Param): Drive => {
  if (isMusic(param)) {
    return "music";
  }
  return isKeyed(param) ? "keyed" : "steady";
};

const driven = (drive: Drive, value: number, time: number, { min, max }: Range): Param => {
  const makers: Readonly<Record<Drive, () => Param>> = {
    steady: () => value,
    keyed: () => withKey(value, { time, value, ease: "inOut" }),
    music: () => ({ music: "bass", from: value, to: value + (max - min) / 5 }),
  };
  return makers[drive]();
};

function DriveMenu({
  label,
  drive,
  onChoose,
}: {
  label: string;
  drive: Drive;
  onChoose: (drive: Drive) => void;
}) {
  const { icon: Icon, name } = drives[drive];
  return (
    <Menu>
      <MenuTrigger
        aria-label={`${label}: ${name}`}
        title={name}
        className={buttonClasses("plain", "tiny", drive === "steady" ? "" : "text-accent-ink")}
      >
        <Icon size={12} aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end" className={menuClasses}>
        {driveIds.map((id) => {
          const { icon: DriveIcon, name: driveName } = drives[id];
          return (
            <MenuItem
              key={id}
              value={id}
              onSelect={() => onChoose(id)}
              className={joinClasses(menuItemClasses, id === drive && "bg-selected")}
            >
              <DriveIcon size={14} aria-hidden="true" />
              {driveName}
            </MenuItem>
          );
        })}
      </MenuContent>
    </Menu>
  );
}

function MusicFields({
  label,
  param,
  range: { step },
  onCommit,
}: {
  label: string;
  param: MusicParam;
  range: Range;
  onCommit: (param: Param) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1 pl-2">
      <SelectInput
        label={`${label} music part`}
        value={param.music}
        options={bands}
        onChange={(music) => onCommit({ ...param, music })}
      />
      <NumberInput
        label={`${label} when quiet`}
        value={param.from}
        step={step}
        onCommit={(from) => onCommit({ ...param, from })}
      />
      <NumberInput
        label={`${label} when loud`}
        value={param.to}
        step={step}
        onCommit={(to) => onCommit({ ...param, to })}
      />
    </div>
  );
}

export function ParamField({
  label,
  param,
  range,
  clip: { start, duration },
  onChange,
  onCommit,
}: {
  label: string;
  param: Param;
  range: Range;
  clip: { readonly start: number; readonly duration: number };
  onChange: (param: Param) => void;
  onCommit: (param: Param) => void;
}) {
  const session = useSession();
  const time = useStore(session.time, (now) => Math.min(duration, Math.max(0, now - start)));
  const value = evaluateParam(param, time, silence);
  const drive = driveOf(param);
  const key = isKeyed(param)
    ? param.keys.find((candidate) => Math.abs(candidate.time - time) < 0.02)
    : undefined;
  const withValue = (next: number): Param =>
    isKeyed(param)
      ? withKey(param, { time: key?.time ?? time, value: next, ease: key?.ease ?? "inOut" })
      : next;

  return (
    <div className="grid gap-1">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          {isMusic(param) ? (
            <p className="flex h-7 items-center text-xs text-quiet">{label}</p>
          ) : (
            <Field label={label}>
              <RangeInput
                label={label}
                value={value}
                range={range}
                onChange={(next) => onChange(withValue(next))}
                onCommit={(next) => onCommit(withValue(next))}
              />
            </Field>
          )}
        </div>
        <DriveMenu
          label={label}
          drive={drive}
          onChoose={(next) =>
            next === drive ? undefined : onCommit(driven(next, value, time, range))
          }
        />
      </div>
      {isMusic(param) ? (
        <MusicFields label={label} param={param} range={range} onCommit={onCommit} />
      ) : null}
      {isKeyed(param) && key ? (
        <div className="flex items-center gap-1 pl-2">
          <SelectInput
            label={`${label} movement to the next point`}
            value={key.ease}
            options={eases}
            onChange={(ease) => onCommit(withKey(param, { ...key, ease }))}
          />
          <button
            type="button"
            className={buttonClasses("plain", "control")}
            onClick={() => onCommit(withoutKey(param, key.time))}
          >
            Remove point
          </button>
        </div>
      ) : null}
    </div>
  );
}
