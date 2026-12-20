import React, { useEffect, useState } from "react";
import { Undo2 } from "lucide-react";
import { Client, ILevelUpCandidate } from "../../Api";
import { useAuth } from "../../Auth";
import { useError } from "../../Errors";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from "../ui";
import { cn } from "../../lib/utils";

interface Row {
  picked: boolean;
  roll: string;
  subclass: string;
}

const NO_SUBCLASS = "__later";

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/**
 * The DM raises one character or the whole party a level. HP comes from the
 * die rolled at the table, or the average when left blank. The player picks
 * any ability score increase or feat on their own sheet.
 */
const LevelUpDialog = ({
  gameId,
  open,
  setOpen,
  onLeveled,
}: {
  gameId: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  onLeveled: () => void;
}) => {
  const auth = useAuth();
  const errors = useError();
  const [party, setParty] = useState<ILevelUpCandidate[] | null>(null);
  const [rows, setRows] = useState<Record<number, Row>>({});
  const [busy, setBusy] = useState(false);

  const load = (data: ILevelUpCandidate[]) => {
    setParty(data);
    setRows(
      Object.fromEntries(
        data.map((c) => [
          c.id,
          { picked: !c.max_level, roll: "", subclass: NO_SUBCLASS },
        ]),
      ),
    );
  };

  useEffect(() => {
    if (!open) return;
    setParty(null);
    Client()
      .get({ path: `/games/${gameId}/level_ups`, token: auth.getToken() })
      .then((r) => load(r.data ?? []))
      .catch((e) => errors.setError(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, gameId]);

  const update = (id: number, change: Partial<Row>) =>
    setRows((prev) => ({ ...prev, [id]: { ...prev[id], ...change } }));

  const picked = (party ?? []).filter((c) => rows[c.id]?.picked);
  const allPicked =
    party != null &&
    party.filter((c) => !c.max_level).every((c) => rows[c.id]?.picked);

  const pickAll = (on: boolean) =>
    setRows((prev) =>
      Object.fromEntries(
        (party ?? []).map((c) => [
          c.id,
          { ...prev[c.id], picked: on && !c.max_level },
        ]),
      ),
    );

  const submit = () => {
    if (!picked.length) return;
    setBusy(true);
    Client()
      .post({
        path: `/games/${gameId}/level_ups`,
        payload: {
          level_ups: picked.map((c) => ({
            character_id: c.id,
            hp_roll: rows[c.id].roll || null,
            subclass:
              rows[c.id].subclass === NO_SUBCLASS ? null : rows[c.id].subclass,
          })),
        },
        token: auth.getToken(),
        showSuccessToast: false,
      })
      .then(() => {
        toast({
          title:
            picked.length === 1
              ? `${picked[0].name} reached level ${picked[0].level + 1}`
              : `${picked.length} characters went up a level`,
          description: "Their players will see what's new on their sheets.",
        });
        onLeveled();
        setOpen(false);
      })
      .catch((e) => errors.setError(e))
      .finally(() => setBusy(false));
  };

  const undo = (c: ILevelUpCandidate) => {
    if (!c.last_level_up) return;
    Client()
      .destroy({
        path: `/games/${gameId}/level_ups/${c.last_level_up.id}`,
        token: auth.getToken(),
        showSuccessToast: false,
      })
      .then((r) => {
        load(r.data ?? []);
        onLeveled();
        toast({
          title: `${c.name} is back to level ${c.last_level_up!.from_level}`,
        });
      })
      .catch((e) => errors.setError(e));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-card sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle className="font-display">Level up</DialogTitle>
          <DialogDescription>
            Leave the roll blank to take the average. Players pick their own
            ability score increase or feat.
          </DialogDescription>
        </DialogHeader>

        {party === null ? (
          <p className="py-6 text-center text-muted-foreground">Loading…</p>
        ) : party.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">
            No characters in this campaign yet.
          </p>
        ) : (
          <div className="flex flex-col">
            <label className="flex min-h-[40px] items-center gap-3 border-b border-hairline px-1 pb-2 text-[13px] font-semibold">
              <Checkbox
                checked={allPicked}
                onCheckedChange={(on) => pickAll(on === true)}
              />
              Whole party
            </label>
            {party.map((c) => {
              const row = rows[c.id];
              if (!row) return null;
              return (
                <div
                  key={c.id}
                  className={cn(
                    "flex flex-col gap-2 border-b border-hairline px-1 py-3",
                    !row.picked && "opacity-60",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Checkbox
                      aria-label={`Level up ${c.name}`}
                      checked={row.picked}
                      disabled={c.max_level}
                      onCheckedChange={(on) =>
                        update(c.id, { picked: on === true })
                      }
                    />
                    <div className="flex min-w-0 flex-grow flex-col">
                      <span className="text-[14px] font-semibold">
                        {c.name}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {c.archetype}{" "}
                        {c.max_level
                          ? `${c.level} · max level`
                          : `${c.level} → ${c.level + 1}`}
                        {c.player ? ` · ${c.player}` : ""}
                      </span>
                    </div>
                    {!c.max_level && (
                      <label className="flex flex-col items-end gap-[2px]">
                        <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted-foreground">
                          {c.hit_die} roll
                        </span>
                        <input
                          aria-label={`${c.name}'s ${c.hit_die} roll`}
                          type="text"
                          inputMode="numeric"
                          disabled={!row.picked}
                          value={row.roll}
                          placeholder={`avg`}
                          onChange={(e) =>
                            update(c.id, {
                              roll: e.target.value.replace(/[^0-9]/g, ""),
                            })
                          }
                          className="h-9 w-[64px] rounded-[8px] border border-border bg-secondary text-center font-mono text-[15px]"
                        />
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {row.roll
                            ? `+${Math.max(1, parseInt(row.roll, 10) + c.con_modifier)} HP`
                            : `+${c.average_gain} HP`}{" "}
                          (con {signed(c.con_modifier)})
                        </span>
                      </label>
                    )}
                  </div>
                  {row.picked && c.needs_subclass && (
                    <div className="flex items-center gap-2 pl-8">
                      <span className="text-[12.5px] text-foreground-2">
                        {c.subclass_label || "Subclass"}
                      </span>
                      <Select
                        value={row.subclass}
                        onValueChange={(v) => update(c.id, { subclass: v })}
                      >
                        <SelectTrigger className="h-9 w-[200px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NO_SUBCLASS}>
                            Pick later
                          </SelectItem>
                          {c.subclass_options.map((name) => (
                            <SelectItem key={name} value={name}>
                              {name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {row.picked && c.ability_choice_next && (
                    <span className="pl-8 text-[12px] text-proficiency">
                      Level {c.level + 1} brings an ability score increase or
                      feat for the player to pick.
                    </span>
                  )}
                  {c.last_level_up && (
                    <button
                      type="button"
                      onClick={() => undo(c)}
                      className="flex items-center gap-1 self-start pl-8 text-[12px] text-muted-foreground underline-offset-2 hover:underline"
                    >
                      <Undo2 className="h-3 w-3" />
                      Undo level {c.last_level_up.from_level} →{" "}
                      {c.last_level_up.to_level}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || picked.length === 0}>
            {picked.length > 1 ? `Level up ${picked.length}` : "Level up"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LevelUpDialog;
