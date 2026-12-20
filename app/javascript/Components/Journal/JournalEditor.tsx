import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { EditorContent, useEditor, Editor, JSONContent } from "@tiptap/react";
import { Range } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCursor from "@tiptap/extension-collaboration-cursor";
import { Awareness } from "y-protocols/awareness";
import {
  Bold,
  Check,
  Heading3,
  Italic,
  List,
  Pencil,
  Sparkles,
  Star,
} from "lucide-react";
import {
  AssistKind,
  Client,
  IAssistLink,
  IItemType,
  IMentionRef,
  IMentionResult,
  INpcType,
} from "../../Api";
import { useError } from "../../Errors";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  ToastAction,
  toast,
} from "../ui";
import { ItemForm } from "../Items";
import { NpcForm } from "../Inventory/NpcsSection";
import { cn } from "../../lib/utils";
import { SyncedDoc } from "./useJournalSync";
import {
  journalMentions,
  hrefFor,
  refKey,
  MENTION_NODES,
  MentionContext,
  PERSON,
  THING,
} from "./mentions";
import { MentionKind } from "./MentionList";
import { Important, IMPORTANT } from "./important";
import AssistDialog, { ASSIST_KINDS } from "./AssistDialog";
import FindMentionsDialog from "./FindMentionsDialog";
import TagPicker from "./TagPicker";
import { afterOverlayCloses } from "../../Hooks/useBackToClose";
import { Highlight, highlightOf, linkHighlight, wholeEntryOf } from "./assist";

interface JournalEditorProps {
  synced: SyncedDoc;
  gameId: number;
  token: string | null;
  user: { name: string; color: string };
  onLinksChange: (links: IMentionRef[]) => void;
  /** refKeys of chips whose record was deleted; shown as plain text. */
  missing?: Set<string>;
  /**
   * Phones only: the entry is read, not edited, so tapping and highlighting
   * text never brings up the keyboard. Highlighted text can still be tagged.
   */
  reading?: boolean;
  /** Switches a phone between reading and editing. */
  setEditing?: (editing: boolean) => void;
}

/** Highlighted words being tagged from read mode. */
interface Tagging {
  kind: MentionKind;
  text: string;
  range: Range;
}

/**
 * What CollaborationCursor reads cursors from. A class, not `{ awareness }`:
 * TipTap 2.1's configure() deep-merges plain objects into the `provider: null`
 * default and drops their keys.
 */
class CursorProvider {
  constructor(readonly awareness: Awareness) {}
}

/** Every distinct @/# link in the body, in reading order. */
const linksIn = (json: JSONContent): IMentionRef[] => {
  const found: IMentionRef[] = [];
  const walk = (node: JSONContent) => {
    if (MENTION_NODES.includes(node.type ?? "") && node.attrs) {
      const { id, type, label } = node.attrs;
      if (!found.some((l) => l.type === type && l.id === id))
        found.push({ id, type, label });
    }
    node.content?.forEach(walk);
  };
  walk(json);
  return found;
};

const toolButton =
  "flex h-9 min-w-[36px] items-center justify-center rounded-[7px] text-foreground-2 hover:bg-card";

/**
 * Starts AI assist on the current highlight; `kind` null asks what to pull
 * out. With nothing highlighted, lore, quests and factions are drafted from
 * the whole entry.
 */
type StartAssist = (kind: AssistKind | null) => void;

const Toolbar = ({
  editor,
  onAssist,
}: {
  editor: Editor;
  onAssist: StartAssist;
}) => (
  <div className="hidden items-center gap-1 rounded-[10px] border border-border bg-secondary p-[5px] lg:flex">
    <button
      type="button"
      aria-label="Bold"
      className={cn(toolButton, editor.isActive("bold") && "bg-card")}
      onClick={() => editor.chain().focus().toggleBold().run()}
    >
      <Bold className="h-4 w-4" />
    </button>
    <button
      type="button"
      aria-label="Italic"
      className={cn(toolButton, editor.isActive("italic") && "bg-card")}
      onClick={() => editor.chain().focus().toggleItalic().run()}
    >
      <Italic className="h-4 w-4" />
    </button>
    <button
      type="button"
      aria-label="Heading"
      className={cn(toolButton, editor.isActive("heading") && "bg-card")}
      onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
    >
      <Heading3 className="h-4 w-4" />
    </button>
    <button
      type="button"
      aria-label="Bulleted list"
      className={cn(toolButton, editor.isActive("bulletList") && "bg-card")}
      onClick={() => editor.chain().focus().toggleBulletList().run()}
    >
      <List className="h-4 w-4" />
    </button>
    <button
      type="button"
      aria-label="Mark important"
      title="Mark important: it shows under Things to remember"
      aria-pressed={editor.isActive(IMPORTANT)}
      className={cn(
        toolButton,
        "gap-[6px] px-2 text-[13px] font-medium",
        editor.isActive(IMPORTANT) && "bg-card text-proficiency-ink",
      )}
      onClick={() => editor.chain().focus().toggleImportant().run()}
    >
      <Star
        className={cn("h-4 w-4", editor.isActive(IMPORTANT) && "fill-current")}
      />
      Important
    </button>
    <span className="mx-[6px] h-[22px] w-px bg-border" />
    <button
      type="button"
      className="min-h-9 rounded-[7px] bg-arcane-soft px-[11px] py-[6px] font-mono text-[13px] font-semibold text-arcane-ink"
      onClick={() => editor.chain().focus().insertContent("@").run()}
    >
      @ person
    </button>
    <button
      type="button"
      className="min-h-9 rounded-[7px] bg-proficiency-soft px-[11px] py-[6px] font-mono text-[13px] font-semibold text-proficiency-ink"
      onClick={() => editor.chain().focus().insertContent("#").run()}
    >
      # thing
    </button>
    <span className="mx-[6px] h-[22px] w-px bg-border" />
    <DropdownMenu>
      <DropdownMenuTrigger
        title={
          editor.state.selection.empty
            ? "Pull lore, quests or factions out of this entry, or highlight text for items, NPCs or places"
            : "Pull items, NPCs, places, lore, quests or factions out of the highlighted text"
        }
        className={cn(
          toolButton,
          "gap-[6px] px-2 text-[13px] font-medium text-arcane-ink disabled:opacity-40",
        )}
      >
        <Sparkles className="h-4 w-4" />
        Assist
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
          {editor.state.selection.empty
            ? "From this entry"
            : "From the highlighted text"}
        </DropdownMenuLabel>
        {ASSIST_KINDS.map(({ kind, label, hint, Icon, whole }) => {
          // Lore, quests and factions can come from the whole entry; the
          // rest need a highlight.
          const empty = editor.state.selection.empty;
          return (
            <DropdownMenuItem
              key={kind}
              disabled={empty && !whole}
              className="flex items-start gap-3 py-2"
              onSelect={() => onAssist(kind)}
            >
              <Icon className="mt-[2px] h-4 w-4 shrink-0" />
              <span className="flex flex-col">
                <span className="font-medium">
                  {empty && whole ? whole.label : label}
                </span>
                <span className="text-[12px] text-muted-foreground">
                  {empty && whole ? whole.hint : hint}
                </span>
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
);

/** On a phone: @ and # without hunting the keyboard, plus Done to drop it. */
const AccessoryBar = ({
  editor,
  onAssist,
  onDone,
}: {
  editor: Editor;
  onAssist: StartAssist;
  onDone: () => void;
}) => (
  <div className="fixed inset-x-0 bottom-0 z-50 flex items-center gap-[6px] border-t border-border bg-rail px-2 pb-[14px] pt-[6px] lg:hidden">
    <button
      type="button"
      className="min-h-11 min-w-12 rounded-[10px] bg-arcane-soft font-mono text-[17px] font-semibold text-arcane-ink"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => editor.chain().focus().insertContent("@").run()}
    >
      @
    </button>
    <button
      type="button"
      className="min-h-11 min-w-12 rounded-[10px] bg-proficiency-soft font-mono text-[17px] font-semibold text-proficiency-ink"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => editor.chain().focus().insertContent("#").run()}
    >
      #
    </button>
    <span className="mx-1 h-6 w-px bg-border" />
    <button
      type="button"
      aria-label="Bold"
      className="h-11 w-11 rounded-[10px] text-foreground-2"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => editor.chain().focus().toggleBold().run()}
    >
      <Bold className="mx-auto h-4 w-4" />
    </button>
    <button
      type="button"
      aria-label="Italic"
      className="h-11 w-11 rounded-[10px] text-foreground-2"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => editor.chain().focus().toggleItalic().run()}
    >
      <Italic className="mx-auto h-4 w-4" />
    </button>
    <button
      type="button"
      aria-label="Mark important"
      aria-pressed={editor.isActive(IMPORTANT)}
      className={cn(
        "h-11 w-11 rounded-[10px] text-foreground-2",
        editor.isActive(IMPORTANT) && "bg-card text-proficiency-ink",
      )}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => editor.chain().focus().toggleImportant().run()}
    >
      <Star
        className={cn(
          "mx-auto h-4 w-4",
          editor.isActive(IMPORTANT) && "fill-current",
        )}
      />
    </button>
    <button
      type="button"
      aria-label={
        editor.state.selection.empty
          ? "AI assist on this entry"
          : "AI assist on the highlighted text"
      }
      className="h-11 w-11 rounded-[10px] text-arcane-ink"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onAssist(null)}
    >
      <Sparkles className="mx-auto h-4 w-4" />
    </button>
    <button
      type="button"
      className="ml-auto min-h-11 rounded-[10px] px-3 text-[14px] font-semibold text-primary"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onDone}
    >
      Done
    </button>
  </div>
);

const pill =
  "flex min-h-11 items-center gap-[7px] rounded-full border border-border-strong bg-card px-4 text-[14px] font-semibold shadow-lg";

/**
 * On a phone, floats above the bottom tabs: Edit while reading, Done while
 * editing with the keyboard down. Highlighting text while reading swaps
 * Edit for ways to tag it.
 */
const PhoneBar = ({
  editor,
  reading,
  highlighted,
  onTag,
  onAssist,
  setEditing,
}: {
  editor: Editor;
  reading: boolean;
  /** Text in the entry is highlighted right now (read mode). */
  highlighted: boolean;
  onTag: (kind: MentionKind) => void;
  onAssist: StartAssist;
  setEditing: (editing: boolean) => void;
}) => {
  // Buttons keep the highlight: a tap would otherwise clear it.
  const keep = (e: React.MouseEvent) => e.preventDefault();
  return (
    <div className="pointer-events-none sticky bottom-3 z-30 flex justify-end lg:hidden">
      {reading && highlighted ? (
        <div className="pointer-events-auto flex w-full items-center gap-[6px] rounded-[14px] border border-border-strong bg-card p-[6px] shadow-lg">
          <button
            type="button"
            onMouseDown={keep}
            onClick={() => onTag("people")}
            className="min-h-11 whitespace-nowrap rounded-[10px] bg-arcane-soft px-3 font-mono text-[14px] font-semibold text-arcane-ink"
          >
            @ Person
          </button>
          <button
            type="button"
            onMouseDown={keep}
            onClick={() => onTag("things")}
            className="min-h-11 whitespace-nowrap rounded-[10px] bg-proficiency-soft px-3 font-mono text-[14px] font-semibold text-proficiency-ink"
          >
            # Thing
          </button>
          <button
            type="button"
            aria-label="Mark important"
            aria-pressed={editor.isActive(IMPORTANT)}
            onMouseDown={keep}
            onClick={() => editor.chain().toggleImportant().run()}
            className={cn(
              "h-11 w-11 rounded-[10px] text-foreground-2",
              editor.isActive(IMPORTANT) && "bg-secondary text-proficiency-ink",
            )}
          >
            <Star
              className={cn(
                "mx-auto h-4 w-4",
                editor.isActive(IMPORTANT) && "fill-current",
              )}
            />
          </button>
          <button
            type="button"
            aria-label="AI assist on the highlighted text"
            onMouseDown={keep}
            onClick={() => onAssist(null)}
            className="h-11 w-11 rounded-[10px] text-arcane-ink"
          >
            <Sparkles className="mx-auto h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Edit entry"
            onClick={() => setEditing(true)}
            className="ml-auto h-11 w-11 rounded-[10px] text-foreground-2"
          >
            <Pencil className="mx-auto h-4 w-4" />
          </button>
        </div>
      ) : reading ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className={cn(pill, "pointer-events-auto text-primary")}
        >
          <Pencil className="h-4 w-4" />
          Edit
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setEditing(false)}
          className={cn(pill, "pointer-events-auto text-primary")}
        >
          <Check className="h-4 w-4" />
          Done
        </button>
      )}
    </div>
  );
};

/** Moves a range in past any spaces at either end of the highlight. */
const trimRange = (editor: Editor, { from, to }: Range): Range => {
  const { doc } = editor.state;
  const blank = (a: number) => /^\s$/.test(doc.textBetween(a, a + 1));
  while (from < to && blank(from)) from += 1;
  while (to > from && blank(to - 1)) to -= 1;
  return { from, to };
};

const JournalEditor = ({
  synced,
  gameId,
  token,
  user,
  onLinksChange,
  missing,
  reading = false,
  setEditing,
}: JournalEditorProps) => {
  const navigate = useNavigate();
  const errors = useError();
  const [creating, setCreating] = useState<{
    kind: MentionKind;
    name: string;
    range: Range;
    /** Tagging highlighted words: the chip replaces them, no space after. */
    inPlace?: boolean;
  } | null>(null);
  const [tagging, setTagging] = useState<Tagging | null>(null);
  const [focused, setFocused] = useState(false);
  const [assist, setAssist] = useState<{
    kind: AssistKind | null;
    highlight: Highlight;
  } | null>(null);
  /** Looking for other untagged mentions of a record just created here. */
  const [finding, setFinding] = useState<IMentionRef | null>(null);
  const ctxRef = useRef<MentionContext>({
    gameId,
    token,
    onCreate: (kind, name, range) => setCreating({ kind, name, range }),
  });
  ctxRef.current = { ...ctxRef.current, gameId, token, missing };

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({ history: false }),
        Collaboration.configure({ document: synced.doc }),
        CollaborationCursor.configure({
          provider: new CursorProvider(synced.awareness),
          user,
        }),
        Important,
        ...journalMentions(ctxRef),
      ],
      editorProps: {
        attributes: {
          class:
            "min-h-[320px] max-w-[760px] text-[16px] leading-[1.75] text-foreground outline-none [&_h3]:font-display [&_h3]:text-[20px] [&_h3]:font-semibold [&_p+p]:mt-[14px] [&_ul]:list-disc [&_ul]:pl-6",
        },
        handleClickOn: (_view, _pos, node) => {
          if (!MENTION_NODES.includes(node.type.name)) return false;
          const ref = { type: node.attrs.type, id: node.attrs.id };
          if (!ctxRef.current.missing?.has(refKey(ref)))
            navigate(hrefFor(ref, ctxRef.current.gameId));
          return true;
        },
      },
      onCreate: ({ editor }) => onLinksChange(linksIn(editor.getJSON())),
      onUpdate: ({ editor }) => onLinksChange(linksIn(editor.getJSON())),
      onFocus: () => setFocused(true),
      onBlur: () => setFocused(false),
    },
    [synced.doc],
  );

  useEffect(() => {
    if (!editor) return;
    if (reading) editor.commands.blur();
    editor.setEditable(!reading, false);
  }, [editor, reading]);

  /**
   * Read mode: whether text in the entry is highlighted. The browser's
   * selection is the truth here; the editor keeps its last one after a tap
   * elsewhere clears the highlight.
   */
  const [highlighted, setHighlighted] = useState(false);
  useEffect(() => {
    if (!editor || !reading) return setHighlighted(false);
    const check = () => {
      const sel = window.getSelection();
      setHighlighted(
        !!sel?.anchorNode &&
          !sel.isCollapsed &&
          editor.view.dom.contains(sel.anchorNode),
      );
    };
    document.addEventListener("selectionchange", check);
    return () => document.removeEventListener("selectionchange", check);
  }, [editor, reading]);

  useEffect(() => {
    editor?.commands.updateUser(user);
  }, [editor, user.name, user.color]);

  /** Replaces the typed @/# query with a chip for the record just created. */
  const linkCreated = (node: string, attrs: IMentionRef) => {
    if (!editor || !creating) return;
    const chip = { type: node, attrs };
    const chain = editor.chain();
    if (!reading) chain.focus();
    chain
      .insertContentAt(
        creating.range,
        creating.inPlace ? chip : [chip, { type: "text", text: " " }],
      )
      .run();
    setCreating(null);
    toast({
      description: `Linked ${attrs.label}. It may be named elsewhere in the journal too.`,
      action: (
        <ToastAction altText="Find mentions" onClick={() => setFinding(attrs)}>
          Find mentions
        </ToastAction>
      ),
    });
  };

  const linkCreatedItem = (item: IItemType) =>
    item.id &&
    linkCreated(THING, { id: item.id, type: "Item", label: item.name });

  const createNpc = (attrs: Partial<INpcType>) =>
    Client()
      .post({
        path: `/games/${gameId}/npcs`,
        payload: {
          npc: {
            name: attrs.name,
            description: attrs.description,
            race: attrs.race,
            archetype: attrs.archetype,
          },
        },
        token,
      })
      .then((r) =>
        linkCreated(PERSON, { id: r.data.id, type: "Npc", label: r.data.name }),
      )
      .catch((e) => errors.setError(e));

  const startAssist: StartAssist = (kind) => {
    if (!editor) return;
    const highlight = highlightOf(editor);
    if (highlight) {
      setAssist({ kind, highlight });
      return;
    }
    // Nothing highlighted: lore, quests and factions can still be drafted
    // from the whole entry (null asks which).
    const wholeKind =
      kind === null || ASSIST_KINDS.some((k) => k.kind === kind && k.whole);
    const whole = wholeKind ? wholeEntryOf(editor) : null;
    if (whole) setAssist({ kind, highlight: whole });
    else
      toast({
        description: wholeKind
          ? "Write something in the entry first."
          : "Highlight some text first.",
      });
  };

  /** Read mode: tag the highlighted words with an existing record or a new one. */
  const startTag = (kind: MentionKind) => {
    if (!editor || editor.state.selection.empty) return;
    const range = trimRange(editor, editor.state.selection);
    const text = editor.state.doc.textBetween(range.from, range.to, " ").trim();
    if (!text) return;
    setTagging({ kind, text, range });
  };

  const tagWith = (item: IMentionResult) => {
    if (!editor || !tagging) return;
    const node =
      item.type === "Character" || item.type === "Npc" ? PERSON : THING;
    editor
      .chain()
      .insertContentAt(tagging.range, {
        type: node,
        attrs: { id: item.id, type: item.type, label: item.label },
      })
      .run();
    window.getSelection()?.removeAllRanges();
    setTagging(null);
  };

  const createForTag = (name: string) => {
    if (!tagging) return;
    const next = {
      kind: tagging.kind,
      name: name || tagging.text,
      range: tagging.range,
      inPlace: true,
    };
    setTagging(null);
    afterOverlayCloses(() => setCreating(next));
  };

  /** Turns the saved records' names in the highlight into chips. */
  const linkAssisted = (links: IAssistLink[], link: boolean) => {
    const highlight = assist?.highlight;
    setAssist(null);
    if (!editor || !highlight || !link) return;
    const linked = linkHighlight(editor, highlight, links);
    if (linked < links.length)
      toast({
        description: `Linked ${linked} of ${links.length} in the text. Use @ or # for the rest.`,
      });
  };

  if (!editor) return null;

  return (
    <div className="flex flex-col gap-4">
      <Toolbar editor={editor} onAssist={startAssist} />
      {reading && editor.isEmpty && (
        <p className="text-[15px] text-muted-foreground">
          Nothing written yet. Tap Edit to start.
        </p>
      )}
      <EditorContent
        editor={editor}
        className={cn(reading && "[&>.ProseMirror]:min-h-0")}
      />
      {setEditing && !(focused && !reading) && (
        <PhoneBar
          editor={editor}
          reading={reading}
          highlighted={highlighted && !editor.state.selection.empty}
          onTag={startTag}
          onAssist={startAssist}
          setEditing={setEditing}
        />
      )}
      {focused && !reading && (
        <AccessoryBar
          editor={editor}
          onAssist={startAssist}
          onDone={() => {
            editor.commands.blur();
            setEditing?.(false);
          }}
        />
      )}
      {tagging && (
        <TagPicker
          kind={tagging.kind}
          text={tagging.text}
          ctx={ctxRef.current}
          onClose={() => setTagging(null)}
          onPick={tagWith}
          onCreate={createForTag}
        />
      )}
      {assist && (
        <AssistDialog
          open
          initialKind={assist.kind}
          passage={assist.highlight}
          gameId={gameId}
          token={token}
          onClose={() => setAssist(null)}
          onSaved={linkAssisted}
        />
      )}
      {finding && (
        <FindMentionsDialog
          open
          onClose={() => setFinding(null)}
          gameId={gameId}
          token={token}
          target={finding}
        />
      )}
      {creating?.kind === "things" && (
        <ItemForm
          open
          initialName={creating.name}
          close={() => setCreating(null)}
          onSaved={linkCreatedItem}
        />
      )}
      {creating?.kind === "people" && (
        <NpcForm
          npc={{ name: creating.name }}
          open
          onClose={() => setCreating(null)}
          onSave={createNpc}
        />
      )}
    </div>
  );
};

export default JournalEditor;
