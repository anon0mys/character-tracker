import { useEffect, useState } from "react";
import { Client } from "../../../Api";
import { useAuth } from "../../../Auth";

/**
 * Saving and deleting one of a campaign's homebrew records:
 * POST/PATCH/DELETE /games/:gameId/:path[/:id], the record under `paramKey`.
 * Errors show as the usual toast, and `busy` clears so the form can be fixed.
 */
const useHomebrewSave = <T extends { id?: number | null }>({
  open,
  gameId,
  path,
  paramKey,
  noun,
  editing,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  gameId: number;
  /** "monsters", "spells"… */
  path: string;
  /** "monster", "spell"… */
  paramKey: string;
  /** "Monster", "Spell"… for the toasts. */
  noun: string;
  /** The homebrew record being edited; null adds a new one. */
  editing: T | null;
  onSaved: (record: T) => void;
  onDeleted: (record: T) => void;
}) => {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setBusy(false);
  }, [open]);

  const base = `/games/${gameId}/${path}`;
  const editingId = editing?.id;

  const save = (payload: Record<string, unknown>) => {
    setBusy(true);
    const request = {
      path: editingId ? `${base}/${editingId}` : base,
      payload: { [paramKey]: payload },
      token: auth.getToken(),
      successMessage: editingId ? `${noun} saved` : `${noun} added`,
    };
    const client = Client();
    (editingId ? client.patch(request) : client.post(request))
      .then((r) => onSaved(r.data as T))
      .catch(() => setBusy(false));
  };

  const remove = () => {
    if (!editing || !editingId) return;
    setBusy(true);
    Client()
      .destroy({
        path: `${base}/${editingId}`,
        token: auth.getToken(),
        successMessage: `${noun} deleted`,
      })
      .then(() => onDeleted(editing))
      .catch(() => setBusy(false));
  };

  return { busy, save, remove: editingId ? remove : undefined };
};

/** A homebrew form opened on a shipped record starts a copy of it. */
const isCopy = (record?: { game_id?: number | null } | null) =>
  !!record && !record.game_id;

/** The name a copy starts with; names must differ from the shipped one. */
const copyName = (name: string) => `${name} (homebrew)`;

export default useHomebrewSave;
export { isCopy, copyName };
