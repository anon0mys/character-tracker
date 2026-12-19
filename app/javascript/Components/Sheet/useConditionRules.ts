import { useEffect, useState } from "react";
import { Client, IRuleType } from "../../Api";
import { useAuth } from "../../Auth";

// The SRD condition rules, fetched once per page load and shared by every sheet.
let cache: IRuleType[] | null = null;
let pending: Promise<IRuleType[]> | null = null;

/** The standard conditions (Blinded … Unconscious) and Exhaustion, with their rules text. */
const useConditionRules = () => {
  const auth = useAuth();
  const [rules, setRules] = useState<IRuleType[]>(cache ?? []);

  useEffect(() => {
    if (cache) return;
    if (!pending) {
      pending = Client()
        .get({ path: "/rules", token: auth.getToken() })
        .then((response) => {
          cache = (response.data as IRuleType[]).filter(
            (r) => r.category === "Conditions",
          );
          return cache;
        })
        .catch(() => {
          pending = null;
          return [];
        });
    }
    let live = true;
    pending.then((r) => live && setRules(r));
    return () => {
      live = false;
    };
  }, []);

  const find = (name: string) =>
    rules.find((r) => r.name.toLowerCase() === name.toLowerCase());

  return { rules, find };
};

export default useConditionRules;
