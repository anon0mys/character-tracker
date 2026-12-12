import { useCallback, useEffect, useState } from "react";
import { Client, ILoreEntryType, LoreLinks } from "../../Api";
import { useAuth } from "../../Auth";
import { useError } from "../../Errors";

/**
 * All the lore the current campaign can see: the shipped entries plus its own
 * homebrew (none without a campaign). `entries` is null while loading;
 * `reload` fetches again after homebrew changes.
 */
const useLore = (gameId: number | null | undefined, enabled = true) => {
  const [entries, setEntries] = useState<ILoreEntryType[] | null>(null);
  const [links, setLinks] = useState<LoreLinks>({});
  const auth = useAuth();
  const errors = useError();

  const reload = useCallback(() => {
    const query = gameId ? `?game_id=${gameId}` : "";
    return Client()
      .get({ path: `/lore${query}`, token: auth.getToken() })
      .then((res) => {
        setEntries(res.data ?? []);
        setLinks(res.links ?? {});
      })
      .catch((e) => errors.setError(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  useEffect(() => {
    if (enabled) reload();
  }, [enabled, reload]);

  return { entries, links, reload };
};

export default useLore;
