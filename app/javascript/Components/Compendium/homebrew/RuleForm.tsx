import React, { useEffect, useState } from "react";
import { IRuleType } from "../../../Api";
import { Input, Textarea } from "../../ui";
import HomebrewDialog, { Field } from "./HomebrewDialog";
import useHomebrewSave from "./useHomebrewSave";

const HOUSE_RULES = "House rules";

interface Draft {
  name: string;
  category: string;
  body: string;
}

const EMPTY: Draft = { name: "", category: HOUSE_RULES, body: "" };

/** Add or edit one of the campaign's house rules. */
const RuleForm = ({
  open,
  rule,
  gameId,
  campaignName,
  categories,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  /** The house rule to edit; null adds a new one. */
  rule: IRuleType | null;
  gameId: number;
  campaignName?: string;
  /** Chapters to suggest. */
  categories: string[];
  onClose: () => void;
  onSaved: (rule: IRuleType) => void;
  onDeleted: (rule: IRuleType) => void;
}) => {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const { busy, save, remove } = useHomebrewSave<IRuleType>({
    open,
    gameId,
    path: "rules",
    paramKey: "rule",
    noun: "House rule",
    editing: rule,
    onSaved,
    onDeleted,
  });

  useEffect(() => {
    if (!open) return;
    setDraft(
      rule
        ? { name: rule.name, category: rule.category, body: rule.body }
        : EMPTY,
    );
  }, [open, rule]);

  const set = (change: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...change }));

  return (
    <HomebrewDialog
      open={open}
      title={rule ? `Edit ${rule.name}` : "Add a house rule"}
      campaignName={campaignName}
      busy={busy}
      canSave={!!draft.name.trim()}
      saveLabel={rule ? "Save" : "Add rule"}
      onSave={() =>
        save({
          name: draft.name.trim(),
          category: draft.category.trim() || HOUSE_RULES,
          body: draft.body,
        })
      }
      onClose={onClose}
      onDelete={remove}
    >
      <Field label="Name" htmlFor="rule-name">
        <Input
          id="rule-name"
          className="min-h-11"
          required
          placeholder="Lingering injuries"
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Field>
      <Field
        label="Chapter"
        htmlFor="rule-category"
        hint="House rules go last in the list, grouped by chapter."
      >
        <Input
          id="rule-category"
          className="min-h-11"
          list="rule-categories"
          value={draft.category}
          onChange={(e) => set({ category: e.target.value })}
        />
        <datalist id="rule-categories">
          {Array.from(new Set([HOUSE_RULES, ...categories])).map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>
      <Field
        label="Rule"
        htmlFor="rule-body"
        hint="Markdown works: **bold**, lists, and | tables |."
      >
        <Textarea
          id="rule-body"
          rows={10}
          value={draft.body}
          onChange={(e) => set({ body: e.target.value })}
        />
      </Field>
    </HomebrewDialog>
  );
};

export default RuleForm;
