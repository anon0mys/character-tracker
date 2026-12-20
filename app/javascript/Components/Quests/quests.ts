import { QuestStatus } from "../../Api";

export const QUEST_STATUSES: QuestStatus[] = ["open", "done", "failed"];

export const STATUS_LABEL: Record<QuestStatus, string> = {
  open: "Open",
  done: "Done",
  failed: "Failed",
};

export const STATUS_CHIP: Record<QuestStatus, string> = {
  open: "bg-arcane-soft text-arcane-ink",
  done: "bg-vitality-soft text-vitality-ink",
  failed: "bg-harm-soft text-harm",
};
