import { useCallback, useEffect, useState } from "react";
import { Client, IArchetypeType, IRaceOption } from "../Api";
import { useAuth } from "../Auth";

/**
 * The classes and races a campaign can pick from: the shipped ones plus its
 * own homebrew (only the shipped ones without a campaign). Empty while
 * loading; `reload` fetches again after homebrew changes.
 */
const useOrigins = (gameId: number | null | undefined, enabled = true) => {
  const [classes, setClasses] = useState<IArchetypeType[]>([]);
  const [races, setRaces] = useState<IRaceOption[]>([]);
  const [loaded, setLoaded] = useState(false);
  const auth = useAuth();

  const reload = useCallback(() => {
    const token = auth.getToken();
    const query = gameId ? `?game_id=${gameId}` : "";
    const client = Client();
    client
      .get({ path: `/archetypes${query}`, token })
      .then((r) => setClasses(r.data ?? []))
      .catch(() => setClasses([]))
      .finally(() => setLoaded(true));
    client
      .get({ path: `/races/options${query}`, token })
      .then((r) => setRaces(r.data ?? []))
      .catch(() => setRaces([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  useEffect(() => {
    if (enabled) reload();
  }, [enabled, reload]);

  return { classes, races, loaded, reload };
};

/** The class a stored or shown name means ("wizard", "Wizard"). */
const findClass = (classes: IArchetypeType[], name?: string | null) => {
  const key = (name ?? "").trim().toLowerCase();
  return key
    ? classes.find(
        (c) => c.name.toLowerCase() === key || c.label.toLowerCase() === key,
      )
    : undefined;
};

export default useOrigins;
export { findClass };
