import React, { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Client, ICharacterType } from "../../Api";
import { useAuth } from "../../Auth";
import { useError } from "../../Errors";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  toast,
} from "../ui";
import { signed } from "./format";

export type RestType = "short" | "long";

interface RestDialogProps {
  character: ICharacterType;
  type: RestType | null;
  onClose: () => void;
  onRested: (character: ICharacterType) => void;
}

const Line = ({ children }: { children: React.ReactNode }) => (
  <li className="flex gap-2 text-[14px] leading-snug">
    <span className="text-muted-foreground">·</span>
    <span>{children}</span>
  </li>
);

/**
 * Short rest: spend hit dice, rolled at the table, to heal. Long rest: a look
 * at what comes back before taking it. Either way a toast says what changed.
 */
const RestDialog = ({
  character,
  type,
  onClose,
  onRested,
}: RestDialogProps) => {
  const auth = useAuth();
  const errors = useError();
  const [dice, setDice] = useState(0);
  const [roll, setRoll] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (type) {
      setDice(0);
      setRoll("");
    }
  }, [type]);

  const hitDie = character.hit_die || character.hit_die_type || "d8";
  const left = character.hit_dice_remaining ?? character.level;
  const con = character.constitution?.modifier ?? 0;
  const max = character.max_hitpoints || 0;
  const current = character.current_hitpoints || 0;
  const rolled = parseInt(roll, 10) || 0;
  const healing =
    dice > 0 ? Math.min(Math.max(0, rolled + dice * con), max - current) : 0;

  const baseMax = character.total_hitpoints || 0;
  const diceBack = Math.min(
    character.level - left,
    Math.max(Math.floor(character.level / 2), 1),
  );
  const slotsUsed = Object.values(character.spell_slots_used ?? {}).some(
    (v) => Number(v) > 0,
  );
  const resets = (on: string[]) =>
    (character.character_trackers ?? [])
      .filter((t) => on.includes(t.reset_on) && t.current_uses > 0)
      .map((t) => t.name);
  const shortResets = resets(["short_rest"]);
  const longResets = resets(["short_rest", "long_rest", "dawn"]);
  const pactUsed =
    character.pact_slot_level != null &&
    Number(character.spell_slots_used?.pact ?? 0) > 0;

  const take = () => {
    if (!character.id || !type) return;
    setBusy(true);
    Client()
      .post({
        path: `/characters/${character.id}/rest`,
        payload:
          type === "short"
            ? { type, hit_dice: dice, hit_dice_roll: rolled }
            : { type },
        token: auth.getToken(),
        showSuccessToast: false,
      })
      .then((response) => {
        onRested(response.data);
        const summary: string[] = response.meta?.summary ?? [];
        toast({
          title: type === "short" ? "Short rest taken" : "Long rest taken",
          description: summary.length
            ? summary.join(" · ")
            : "Nothing needed refilling.",
        });
        onClose();
      })
      .catch((err) => errors.setError(err))
      .finally(() => setBusy(false));
  };

  return (
    <Dialog open={!!type} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="border-border bg-card">
        {type === "short" ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-display">Short rest</DialogTitle>
              <DialogDescription>
                Roll the hit dice you spend and type the total. Con is added per
                die.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-end gap-6">
                <div className="flex flex-col gap-[6px]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                    Hit dice to spend
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Fewer hit dice"
                      onClick={() => setDice((d) => Math.max(0, d - 1))}
                      className="flex h-10 w-10 items-center justify-center rounded-md border border-border-strong"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-[72px] text-center font-mono text-[17px]">
                      {dice}
                      {hitDie}
                    </span>
                    <button
                      type="button"
                      aria-label="More hit dice"
                      onClick={() => setDice((d) => Math.min(left, d + 1))}
                      className="flex h-10 w-10 items-center justify-center rounded-md border border-border-strong"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {left} of {character.level} left
                  </span>
                </div>
                <label className="flex flex-col gap-[6px]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                    Total rolled
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    disabled={dice === 0}
                    value={roll}
                    onChange={(e) =>
                      setRoll(e.target.value.replace(/[^0-9]/g, ""))
                    }
                    placeholder={
                      dice > 0
                        ? `${dice}–${dice * parseInt(hitDie.replace(/\D/g, "") || "8", 10)}`
                        : "—"
                    }
                    className="h-10 w-[96px] rounded-[10px] border border-border bg-secondary text-center font-mono text-[17px] disabled:opacity-50"
                  />
                  <span className="font-mono text-[11px] text-muted-foreground">
                    Con {signed(con)} per die
                  </span>
                </label>
              </div>
              <ul className="flex flex-col gap-1">
                {dice > 0 && (
                  <Line>
                    Heal{" "}
                    <span className="font-mono">
                      {healing} HP ({current} → {current + healing} of {max})
                    </span>
                  </Line>
                )}
                {pactUsed && <Line>Pact slots refill</Line>}
                {shortResets.length > 0 && (
                  <Line>Refill {shortResets.join(", ")}</Line>
                )}
                {dice === 0 && !pactUsed && shortResets.length === 0 && (
                  <Line>Nothing to refill. Add hit dice to heal.</Line>
                )}
              </ul>
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-display">Long rest</DialogTitle>
              <DialogDescription>Here is what comes back.</DialogDescription>
            </DialogHeader>
            <ul className="flex flex-col gap-1">
              <Line>
                HP to full{" "}
                <span className="font-mono">
                  ({current} → {baseMax})
                </span>
              </Line>
              {diceBack > 0 && (
                <Line>
                  <span className="font-mono">{diceBack}</span> hit{" "}
                  {diceBack === 1 ? "die" : "dice"} back
                </Line>
              )}
              {slotsUsed && <Line>Spell slots refill</Line>}
              {longResets.length > 0 && (
                <Line>Refill {longResets.join(", ")}</Line>
              )}
              {(character.exhaustion ?? 0) > 0 && (
                <Line>
                  Exhaustion{" "}
                  <span className="font-mono">
                    {character.exhaustion} → {character.exhaustion - 1}
                  </span>
                </Line>
              )}
              {(character.temp_hitpoints ?? 0) > 0 && (
                <Line>Temp HP clear</Line>
              )}
              {(character.max_hitpoints_bonus ?? 0) > 0 && (
                <Line>Bonus max HP from spells ends</Line>
              )}
            </ul>
          </>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={take} disabled={busy}>
            {type === "short" ? "Take short rest" : "Take long rest"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RestDialog;
