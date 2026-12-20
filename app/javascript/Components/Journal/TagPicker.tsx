import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { IMentionResult } from "../../Api";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui";
import MentionList, { MentionKind } from "./MentionList";
import { fetchResults, MentionContext } from "./mentions";

interface TagPickerProps {
  kind: MentionKind;
  /** The highlighted words, searched for straight away. */
  text: string;
  ctx: MentionContext;
  onClose: () => void;
  onPick: (item: IMentionResult) => void;
  /** Make a new NPC or item named `name` and tag the words with it. */
  onCreate: (name: string) => void;
}

/**
 * Tags highlighted words while reading an entry: the @ / # typeahead in a
 * dialog, searching for the highlight. The search box isn't focused on open,
 * so a phone's keyboard stays down unless they want to change the search.
 */
const TagPicker = ({
  kind,
  text,
  ctx,
  onClose,
  onPick,
  onCreate,
}: TagPickerProps) => {
  const [query, setQuery] = useState(text);
  const [items, setItems] = useState<IMentionResult[]>([]);

  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        fetchResults(ctx, kind, query.trim())
          .then((found) => live && setItems(found))
          .catch(() => live && setItems([])),
      query === text ? 0 : 200,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, query]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-[400px] gap-3"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="font-display">
            Tag “{text}” as {kind === "people" ? "a person" : "a thing"}
          </DialogTitle>
        </DialogHeader>
        <label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-border bg-secondary px-3">
          <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
          <span className="sr-only">Search</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-grow bg-transparent text-[16px] outline-none"
          />
        </label>
        <MentionList
          kind={kind}
          query={query.trim()}
          items={items}
          command={onPick}
          onCreate={() => onCreate(query.trim())}
          className="w-full border-0 p-0 shadow-none"
        />
      </DialogContent>
    </Dialog>
  );
};

export default TagPicker;
