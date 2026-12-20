import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Client, IFactionType, ILocationType, INpcType } from "../../Api";
import { useAuth } from "../../Auth";
import { useError } from "../../Errors";
import { cn } from "../../lib/utils";
import useRecordView from "../../Hooks/useRecordView";
import { PHONE_TAKEOVER } from "../Shared/recordPanel";
import { initials } from "../Shell";
import MentionedInJournal from "../Journal/MentionedInJournal";
import { hrefFor } from "../Journal/mentions";
import DeleteFaction from "./DeleteFaction";
import FactionForm, { FactionDraft, draftFrom } from "./FactionForm";

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const FactionsSection = ({ gameId }: { gameId: number }) => {
  const auth = useAuth();
  const client = Client();
  const errors = useError();
  const token = auth.getToken();
  const [factions, setFactions] = useState<IFactionType[]>([]);
  const [npcs, setNpcs] = useState<INpcType[]>([]);
  const [locations, setLocations] = useState<ILocationType[]>([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<FactionDraft | null>(null);
  const [deleting, setDeleting] = useState(false);
  // The open faction lives in the URL (?faction=3) so journal chips can link to it.
  const view = useRecordView();
  const selectedId = Number(view.params.get("faction")) || null;

  const loadFactions = () =>
    client
      .get({ path: `/games/${gameId}/factions`, token })
      .then((r) => setFactions(r.data ?? []))
      .catch((e) => errors.setError(e));

  useEffect(() => {
    loadFactions();
    client
      .get({ path: `/games/${gameId}/npcs`, token })
      .then((r) => setNpcs(r.data ?? []))
      .catch((e) => errors.setError(e));
    client
      .get({ path: `/games/${gameId}/locations`, token })
      .then((r) => setLocations(r.data ?? []))
      .catch((e) => errors.setError(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  const save = (draft: FactionDraft) => {
    const payload = {
      faction: {
        name: draft.name?.trim(),
        description: draft.description,
        npc_ids: draft.npc_ids,
        location_ids: draft.location_ids,
      },
    };
    const request = draft.id
      ? client.patch({
          path: `/games/${gameId}/factions/${draft.id}`,
          payload,
          token,
        })
      : client.post({ path: `/games/${gameId}/factions`, payload, token });
    request
      .then((r) => {
        setEditing(null);
        view.open({ faction: r.data.id });
        loadFactions();
      })
      .catch((e) => errors.setError(e));
  };

  const remove = (faction: IFactionType) =>
    client
      .destroy({ path: `/games/${gameId}/factions/${faction.id}`, token })
      .then(() => {
        setDeleting(false);
        view.closeAll({ faction: null });
        loadFactions();
      })
      .catch((e) => errors.setError(e));

  const needle = query.trim().toLowerCase();
  const visible = factions.filter(
    (f) =>
      !needle ||
      `${f.name} ${f.members.map((m) => m.name).join(" ")}`
        .toLowerCase()
        .includes(needle),
  );
  const faction = factions.find((f) => f.id === selectedId) ?? null;

  return (
    <div className="flex min-h-0 flex-col gap-[18px] lg:flex-row">
      <section
        aria-label="Factions in this campaign"
        className="flex w-full flex-shrink-0 flex-col gap-[10px] self-start rounded-[14px] border border-border bg-card p-3 lg:w-[360px]"
      >
        <div className="flex items-center gap-2">
          <label htmlFor="faction-q" className="sr-only">
            Search factions
          </label>
          <input
            id="faction-q"
            type="search"
            placeholder="Search factions or members"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-11 min-w-0 flex-grow rounded-[10px] border border-border bg-background px-[13px] text-[14px]"
          />
          <button
            type="button"
            onClick={() => setEditing(draftFrom(null))}
            className="min-h-11 whitespace-nowrap rounded-[10px] bg-primary px-[14px] text-[14px] font-semibold text-primary-foreground"
          >
            Add faction
          </button>
        </div>
        {visible.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => view.open({ faction: f.id })}
            className={cn(
              "flex min-h-[52px] items-center gap-[10px] rounded-[9px] px-[10px] py-2 text-left",
              f.id === selectedId && "bg-proficiency-soft",
            )}
          >
            <span className="flex min-w-0 flex-grow flex-col gap-[1px]">
              <span className="text-[14px] font-semibold">{f.name}</span>
              {f.members.length > 0 && (
                <span className="truncate text-[12px] text-muted-foreground">
                  {f.members.map((m) => m.name).join(", ")}
                </span>
              )}
            </span>
            <span
              className="flex-shrink-0 font-mono text-[12px] text-foreground-2"
              title={plural(f.members.length, "member")}
            >
              {f.members.length}
            </span>
          </button>
        ))}
        {factions.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted-foreground">
            No factions yet. Add the guilds, cults and houses the party runs
            into.
          </p>
        ) : (
          visible.length === 0 && (
            <p className="py-6 text-center text-[13px] text-muted-foreground">
              No factions match “{query.trim()}”.
            </p>
          )
        )}
      </section>

      {faction && (
        <section
          aria-labelledby="faction-h"
          className={cn(
            "flex min-h-[460px] min-w-0 flex-grow flex-col gap-4 rounded-[14px] border border-border-strong bg-card p-[18px] lg:px-[22px] lg:py-5",
            PHONE_TAKEOVER,
          )}
        >
          <button
            type="button"
            onClick={() => view.closeAll({ faction: null })}
            className="self-start text-[13px] font-medium text-primary lg:hidden"
          >
            All factions
          </button>
          <div className="flex flex-wrap items-start gap-[14px]">
            <div className="flex min-w-0 flex-grow flex-col gap-[6px]">
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                Faction · {plural(faction.members.length, "member")}
              </span>
              <h2
                id="faction-h"
                className="font-display text-[30px] font-semibold leading-[1.05]"
              >
                {faction.name}
              </h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(draftFrom(faction))}
                className="min-h-11 whitespace-nowrap rounded-[10px] border border-border-strong bg-secondary px-4 text-[14px] font-medium"
              >
                Edit faction
              </button>
              <button
                type="button"
                onClick={() => setDeleting(true)}
                className="min-h-11 whitespace-nowrap rounded-[10px] border border-border-strong px-4 text-[14px] font-medium text-harm"
              >
                Delete
              </button>
            </div>
          </div>

          {faction.description ? (
            <p className="whitespace-pre-line text-[14.5px] leading-[1.65] text-foreground">
              {faction.description}
            </p>
          ) : (
            <p className="text-[14px] text-muted-foreground">
              No notes yet.{" "}
              <button
                type="button"
                onClick={() => setEditing(draftFrom(faction))}
                className="font-medium text-primary"
              >
                Add some
              </button>
            </p>
          )}

          <div className="flex items-center gap-[10px]">
            <h3 className="font-display text-[20px] font-semibold">Members</h3>
            <span className="font-mono text-[12px] text-muted-foreground">
              {faction.members.length}
            </span>
          </div>
          {faction.members.length > 0 ? (
            <ul className="grid gap-[2px] sm:grid-cols-2">
              {faction.members.map((m) => (
                <li key={m.id}>
                  <Link
                    to={hrefFor({ type: "Npc", id: m.id }, gameId)}
                    className="flex min-h-[48px] items-center gap-[10px] rounded-[9px] px-[10px] py-[6px] hover:bg-secondary"
                  >
                    <span className="flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-[10px] text-foreground-2">
                      {initials(m.name)}
                    </span>
                    <span className="flex min-w-0 flex-col gap-[1px]">
                      <span className="truncate text-[14px] font-semibold">
                        {m.name}
                      </span>
                      {m.archetype && (
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {capitalize(m.archetype)}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-muted-foreground">
              No members yet.{" "}
              <button
                type="button"
                onClick={() => setEditing(draftFrom(faction))}
                className="font-medium text-primary"
              >
                Pick NPCs
              </button>
            </p>
          )}

          {faction.places.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="font-display text-[20px] font-semibold">
                Places they hold
              </h3>
              <div className="flex flex-wrap gap-2">
                {faction.places.map((p) => (
                  <Link
                    key={p.id}
                    to={hrefFor({ type: "Location", id: p.id }, gameId)}
                    className="flex min-h-9 items-center rounded-full border border-border-strong px-[13px] text-[13px] font-medium hover:bg-secondary"
                  >
                    {p.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <MentionedInJournal type="Faction" id={faction.id} />
        </section>
      )}

      <FactionForm
        faction={editing}
        npcs={npcs}
        locations={locations}
        open={editing !== null}
        onClose={() => setEditing(null)}
        onSave={save}
      />
      {faction && (
        <DeleteFaction
          faction={faction}
          open={deleting}
          onClose={() => setDeleting(false)}
          onDelete={() => remove(faction)}
        />
      )}
    </div>
  );
};

export default FactionsSection;
