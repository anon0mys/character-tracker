import { Editor } from "@tiptap/react";
import { Node as PMNode } from "@tiptap/pm/model";
import { IAssistLink } from "../../Api";
import { PERSON, THING } from "./mentions";
import { Passage } from "./AssistDialog";

/** How much of the entry around the highlight goes along as context. */
const CONTEXT_CHARS = 1500;
/** How far past the original highlight a name is still looked for. */
const SLACK = 400;

/** Where the highlight was, so the saved records can be linked there. */
interface Highlight extends Passage {
  from: number;
  to: number;
  /** The doc's size when the highlight was taken, to allow for edits since. */
  size: number;
}

/** A chip's text, so @/# links read as their names. */
const leafText = (node: PMNode) =>
  node.attrs?.label ? String(node.attrs.label) : "";

/** The editor's current selection as a passage for AI assist, or null if nothing is highlighted. */
const highlightOf = (editor: Editor): Highlight | null => {
  const { doc, selection } = editor.state;
  if (selection.empty) return null;
  const { from, to } = selection;
  const text = doc.textBetween(from, to, "\n", leafText).trim();
  if (!text) return null;
  const size = doc.content.size;
  const context = doc.textBetween(
    Math.max(0, from - CONTEXT_CHARS),
    Math.min(size, to + CONTEXT_CHARS),
    "\n",
    leafText,
  );
  return { text, context, from, to, size };
};

/**
 * The whole entry as one passage, for drafting lore, quests or factions
 * from an entry with nothing highlighted. Its "highlight" spans the document, so the saved
 * entries' names get linked wherever they first appear.
 */
const wholeEntryOf = (editor: Editor): Highlight | null => {
  const { doc } = editor.state;
  const size = doc.content.size;
  const text = doc.textBetween(0, size, "\n", leafText).trim();
  if (!text) return null;
  return { text, context: "", from: 0, to: size, size, whole: true };
};

const WORD = /[\p{L}\p{N}]/u;

/**
 * Finds `phrase` (any case, whole words) in the text between `from` and `to`,
 * as a document range. Chips count as one opaque character, so a name already
 * linked is never matched again.
 */
const findPhrase = (doc: PMNode, phrase: string, from: number, to: number) => {
  const needle = phrase.trim().toLowerCase();
  if (!needle) return null;
  let found: { from: number; to: number } | null = null;
  doc.nodesBetween(from, to, (node, pos) => {
    if (found) return false;
    if (!node.isTextblock) return true;
    let text = "";
    const at: number[] = [];
    node.forEach((child, offset) => {
      const start = pos + 1 + offset;
      if (child.isText) {
        for (let i = 0; i < child.text!.length; i++) {
          text += child.text![i];
          at.push(start + i);
        }
      } else {
        text += "￼";
        at.push(start);
      }
    });
    const hay = text.toLowerCase();
    for (
      let i = hay.indexOf(needle);
      i !== -1;
      i = hay.indexOf(needle, i + 1)
    ) {
      const end = i + needle.length;
      const bounded =
        (i === 0 || !WORD.test(text[i - 1])) &&
        (end === text.length || !WORD.test(text[end]));
      const range = { from: at[i], to: at[end - 1] + 1 };
      if (bounded && range.from >= from && range.to <= to) {
        found = range;
        break;
      }
    }
    return false;
  });
  return found as { from: number; to: number } | null;
};

/**
 * Turns the words each saved record was written as into @/# chips, near
 * where the highlight was. Returns how many it linked; a name that can't be
 * found (someone edited it meanwhile) is left as text.
 */
const linkHighlight = (
  editor: Editor,
  highlight: Highlight,
  links: IAssistLink[],
) => {
  let linked = 0;
  links.forEach((link) => {
    const { doc } = editor.state;
    const size = doc.content.size;
    const end = Math.min(
      size,
      highlight.to + Math.max(0, size - highlight.size),
    );
    // Inside the highlight first, then a little around it.
    const windows = [
      [highlight.from, end],
      [Math.max(0, highlight.from - SLACK), Math.min(size, end + SLACK)],
    ];
    let range: { from: number; to: number } | null = null;
    for (const [a, b] of windows)
      for (const phrase of [link.written_as, link.label])
        range ??= findPhrase(doc, phrase, a, b);
    if (!range) return;
    const node =
      link.type === "Npc" || link.type === "Character" ? PERSON : THING;
    editor
      .chain()
      .insertContentAt(range, {
        type: node,
        attrs: { id: link.id, type: link.type, label: link.label },
      })
      .run();
    linked += 1;
  });
  return linked;
};

export { highlightOf, wholeEntryOf, linkHighlight, findPhrase };
export type { Highlight };
