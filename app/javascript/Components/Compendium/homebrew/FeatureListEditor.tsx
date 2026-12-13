import React from "react";
import { Plus, X } from "lucide-react";
import { IOriginFeature } from "../../../Api";
import { Button, Input, Label, Textarea } from "../../ui";

/**
 * A list of named rules (race traits, class and subclass features), each with
 * its text and, for class and subclass features, the level it comes at. Rows
 * stack on a phone; blank rows are dropped on save.
 */
const FeatureListEditor = ({
  id,
  label,
  addLabel,
  rows,
  onChange,
  withLevel = false,
  hint,
}: {
  id: string;
  label: string;
  addLabel: string;
  rows: IOriginFeature[];
  onChange: (rows: IOriginFeature[]) => void;
  /** Class and subclass features come at a level (1–20). */
  withLevel?: boolean;
  hint?: string;
}) => {
  const update = (i: number, change: Partial<IOriginFeature>) =>
    onChange(rows.map((row, j) => (j === i ? { ...row, ...change } : row)));
  const remove = (i: number) => onChange(rows.filter((_, j) => j !== i));
  const add = () =>
    onChange([
      ...rows,
      {
        name: "",
        description: "",
        ...(withLevel
          ? { level: rows.length ? (rows[rows.length - 1].level ?? 1) : 1 }
          : {}),
      },
    ]);

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      {hint && <p className="text-[12px] text-muted-foreground">{hint}</p>}
      {rows.map((row, i) => (
        <div
          key={i}
          className="flex flex-col gap-2 rounded-[10px] border border-border bg-secondary/50 p-[10px]"
        >
          <div className="flex items-end gap-2">
            {withLevel && (
              <div className="flex w-[72px] flex-shrink-0 flex-col gap-1">
                <Label
                  htmlFor={`${id}-${i}-level`}
                  className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground"
                >
                  Level
                </Label>
                <Input
                  id={`${id}-${i}-level`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  className="min-h-11 font-mono"
                  value={row.level ?? ""}
                  onChange={(e) =>
                    update(i, {
                      level: Math.min(
                        20,
                        Math.max(1, parseInt(e.target.value) || 1),
                      ),
                    })
                  }
                />
              </div>
            )}
            <div className="flex min-w-0 flex-grow flex-col gap-1">
              <Label
                htmlFor={`${id}-${i}-name`}
                className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground"
              >
                Name
              </Label>
              <Input
                id={`${id}-${i}-name`}
                className="min-h-11"
                value={row.name}
                onChange={(e) => update(i, { name: e.target.value })}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11 flex-shrink-0 text-muted-foreground"
              aria-label={`Remove ${row.name || "this row"}`}
              onClick={() => remove(i)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <Textarea
            aria-label={`${row.name || "Row"} text`}
            rows={3}
            placeholder="What it does"
            value={row.description}
            onChange={(e) => update(i, { description: e.target.value })}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="min-h-11 self-start"
        onClick={add}
      >
        <Plus className="mr-1 h-4 w-4" />
        {addLabel}
      </Button>
    </fieldset>
  );
};

export default FeatureListEditor;
