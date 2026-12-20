import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Client,
  ILocationType,
  INpcType,
  IQuestType,
  QuestStatus,
} from "../../Api";
import { useAuth } from "../../Auth";
import { useError } from "../../Errors";
import { cn } from "../../lib/utils";
import useRecordView from "../../Hooks/useRecordView";
import { PHONE_TAKEOVER } from "../Shared/recordPanel";
import MentionedInJournal from "../Journal/MentionedInJournal";
import { hrefFor } from "../Journal/mentions";
import DeleteQuest from "./DeleteQuest";
import QuestForm from "./QuestForm";
import { QUEST_STATUSES, STATUS_CHIP, STATUS_LABEL } from "./quests";

type Filter = QuestStatus | "all";
const FILTERS: Filter[] = [...QUEST_STATUSES, "all"];

/** "from Gundren · Wave Echo Cave", or nothing. */
const byline = (quest: IQuestType) =>
  [quest.giver_name && `from ${quest.giver_name}`, quest.location_name]
    .filter(Boolean)
    .join(" · ");

const QuestsSection = ({ gameId }: { gameId: number }) => {
  const auth = useAuth();
  const client = Client();
  const errors = useError();
  const token = auth.getToken();
  const [quests, setQuests] = useState<IQuestType[]>([]);
  const [npcs, setNpcs] = useState<INpcType[]>([]);
  const [locations, setLocations] = useState<ILocationType[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("open");
  const [editing, setEditing] = useState<Partial<IQuestType> | null>(null);
  const [deleting, setDeleting] = useState(false);
  // The open quest lives in the URL (?quest=3) so journal chips can link to it.
  const view = useRecordView();
  const selectedId = Number(view.params.get("quest")) || null;

  const loadQuests = () =>
    client
      .get({ path: `/games/${gameId}/quests`, token })
      .then((r) => setQuests(r.data ?? []))
      .catch((e) => errors.setError(e));

  useEffect(() => {
    loadQuests();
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

  const update = (id: number, payload: Partial<IQuestType>) =>
    client.patch({
      path: `/games/${gameId}/quests/${id}`,
      payload: { quest: payload },
      token,
    });

  const save = (attrs: Partial<IQuestType>) => {
    const payload = {
      name: attrs.name?.trim(),
      status: attrs.status ?? "open",
      description: attrs.description,
      reward: attrs.reward,
      giver_id: attrs.giver_id ?? null,
      location_id: attrs.location_id ?? null,
    };
    const request = attrs.id
      ? update(attrs.id, payload)
      : client.post({
          path: `/games/${gameId}/quests`,
          payload: { quest: payload },
          token,
        });
    request
      .then((r) => {
        setEditing(null);
        // A new quest is open; make sure the list shows it.
        if (!attrs.id && filter !== "all") setFilter("open");
        view.open({ quest: r.data.id });
        loadQuests();
      })
      .catch((e) => errors.setError(e));
  };

  const setStatus = (quest: IQuestType, status: QuestStatus) => {
    if (quest.status === status) return;
    setQuests((qs) =>
      qs.map((q) => (q.id === quest.id ? { ...q, status } : q)),
    );
    update(quest.id, { status })
      .then(loadQuests)
      .catch((e) => {
        errors.setError(e);
        loadQuests();
      });
  };

  const remove = (quest: IQuestType) =>
    client
      .destroy({ path: `/games/${gameId}/quests/${quest.id}`, token })
      .then(() => {
        setDeleting(false);
        view.closeAll({ quest: null });
        loadQuests();
      })
      .catch((e) => errors.setError(e));

  const counts = QUEST_STATUSES.reduce(
    (acc, s) => ({ ...acc, [s]: quests.filter((q) => q.status === s).length }),
    { all: quests.length } as Record<Filter, number>,
  );
  const needle = query.trim().toLowerCase();
  const visible = quests.filter(
    (q) =>
      (filter === "all" || q.status === filter) &&
      (!needle ||
        `${q.name} ${q.giver_name ?? ""} ${q.location_name ?? ""}`
          .toLowerCase()
          .includes(needle)),
  );
  const quest = quests.find((q) => q.id === selectedId) ?? null;

  return (
    <div className="flex min-h-0 flex-col gap-[18px] lg:flex-row">
      <section
        aria-label="Quests in this campaign"
        className="flex w-full flex-shrink-0 flex-col gap-[10px] self-start rounded-[14px] border border-border bg-card p-3 lg:w-[360px]"
      >
        <div className="flex items-center gap-2">
          <label htmlFor="quest-q" className="sr-only">
            Search quests
          </label>
          <input
            id="quest-q"
            type="search"
            placeholder="Search quests"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-11 min-w-0 flex-grow rounded-[10px] border border-border bg-background px-[13px] text-[14px]"
          />
          <button
            type="button"
            onClick={() => setEditing({ status: "open" })}
            className="min-h-11 rounded-[10px] bg-primary px-[14px] text-[14px] font-semibold text-primary-foreground"
          >
            Add quest
          </button>
        </div>
        <div
          role="group"
          aria-label="Show quests"
          className="flex rounded-[10px] border border-border bg-rail p-[3px]"
        >
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                "flex min-h-9 flex-1 items-center justify-center gap-[6px] rounded-[8px] px-2 text-[13px]",
                filter === f ? "bg-card font-semibold" : "text-foreground-2",
              )}
            >
              {f === "all" ? "All" : STATUS_LABEL[f]}
              <span className="font-mono text-[11px] text-muted-foreground">
                {counts[f]}
              </span>
            </button>
          ))}
        </div>
        {visible.map((q) => (
          <button
            key={q.id}
            type="button"
            onClick={() => view.open({ quest: q.id })}
            className={cn(
              "flex min-h-[52px] items-center gap-[10px] rounded-[9px] px-[10px] py-2 text-left",
              q.id === selectedId && "bg-proficiency-soft",
            )}
          >
            <span className="flex min-w-0 flex-grow flex-col gap-[1px]">
              <span
                className={cn(
                  "text-[14px] font-semibold",
                  q.status !== "open" && "text-foreground-2",
                  q.status === "failed" && "line-through",
                )}
              >
                {q.name}
              </span>
              {byline(q) && (
                <span className="truncate text-[12px] text-muted-foreground">
                  {byline(q)}
                </span>
              )}
            </span>
            {filter === "all" && (
              <span
                className={cn(
                  "flex-shrink-0 rounded-full px-2 py-[3px] font-mono text-[10px] uppercase tracking-[0.08em]",
                  STATUS_CHIP[q.status],
                )}
              >
                {STATUS_LABEL[q.status]}
              </span>
            )}
          </button>
        ))}
        {quests.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted-foreground">
            No quests yet. Add one when the party takes a job.
          </p>
        ) : (
          visible.length === 0 && (
            <p className="py-6 text-center text-[13px] text-muted-foreground">
              {needle
                ? `No quests match “${query.trim()}”.`
                : filter === "open"
                  ? "No open quests."
                  : `No ${STATUS_LABEL[filter as QuestStatus].toLowerCase()} quests.`}
            </p>
          )
        )}
      </section>

      {quest && (
        <section
          aria-labelledby="quest-h"
          className={cn(
            "flex min-h-[460px] min-w-0 flex-grow flex-col gap-4 rounded-[14px] border border-border-strong bg-card p-[18px] lg:px-[22px] lg:py-5",
            PHONE_TAKEOVER,
          )}
        >
          <button
            type="button"
            onClick={() => view.closeAll({ quest: null })}
            className="self-start text-[13px] font-medium text-primary lg:hidden"
          >
            All quests
          </button>
          <div className="flex flex-wrap items-start gap-[14px]">
            <div className="flex min-w-0 flex-grow flex-col gap-[6px]">
              <span
                className={cn(
                  "self-start rounded-full px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em]",
                  STATUS_CHIP[quest.status],
                )}
              >
                {STATUS_LABEL[quest.status]}
              </span>
              <h2
                id="quest-h"
                className="font-display text-[30px] font-semibold leading-[1.05]"
              >
                {quest.name}
              </h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(quest)}
                className="min-h-11 whitespace-nowrap rounded-[10px] border border-border-strong bg-secondary px-4 text-[14px] font-medium"
              >
                Edit quest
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

          <div
            role="group"
            aria-label="Quest status"
            className="flex self-start rounded-[10px] border border-border bg-rail p-[3px]"
          >
            {QUEST_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={quest.status === s}
                onClick={() => setStatus(quest, s)}
                className={cn(
                  "min-h-10 rounded-[8px] px-4 text-[13px]",
                  quest.status === s
                    ? "bg-card font-semibold"
                    : "text-foreground-2",
                )}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>

          <div className="grid gap-[9px] sm:grid-cols-3">
            {(
              [
                [
                  "Given by",
                  quest.giver_name,
                  quest.giver_id &&
                    hrefFor({ type: "Npc", id: quest.giver_id }, gameId),
                ],
                [
                  "Where",
                  quest.location_name,
                  quest.location_id &&
                    hrefFor(
                      { type: "Location", id: quest.location_id },
                      gameId,
                    ),
                ],
                ["Reward", quest.reward, null],
              ] as [string, string | null, string | null | 0][]
            ).map(([title, value, href]) => (
              <div
                key={title}
                className="flex flex-col gap-[2px] rounded-[10px] bg-secondary px-3 py-[10px]"
              >
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                  {title}
                </span>
                {value && href ? (
                  <Link
                    to={href}
                    className="text-[14px] font-semibold text-primary hover:underline"
                  >
                    {value}
                  </Link>
                ) : (
                  <span
                    className={cn(
                      "text-[14px]",
                      value ? "font-semibold" : "text-muted-foreground",
                    )}
                  >
                    {value || "not set"}
                  </span>
                )}
              </div>
            ))}
          </div>

          {quest.description ? (
            <p className="whitespace-pre-line text-[14.5px] leading-[1.65] text-foreground">
              {quest.description}
            </p>
          ) : (
            <p className="text-[14px] text-muted-foreground">
              No notes yet.{" "}
              <button
                type="button"
                onClick={() => setEditing(quest)}
                className="font-medium text-primary"
              >
                Add some
              </button>
            </p>
          )}

          <MentionedInJournal type="Quest" id={quest.id} />
        </section>
      )}

      <QuestForm
        quest={editing}
        npcs={npcs}
        locations={locations}
        open={editing !== null}
        onClose={() => setEditing(null)}
        onSave={save}
      />
      {quest && (
        <DeleteQuest
          quest={quest}
          open={deleting}
          onClose={() => setDeleting(false)}
          onDelete={() => remove(quest)}
        />
      )}
    </div>
  );
};

export default QuestsSection;
