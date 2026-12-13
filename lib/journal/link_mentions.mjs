// Turns words in journal entries' Yjs documents into @/# chips, as the
// smallest change that does it, so it merges with whatever people are typing
// at the same time. Used by JournalMentionTagger.
//
// A chip splits the run of text it sits in. The words after the chip stay in
// the run's own Yjs text, and the words before it move to a new one: anyone
// typing later in the paragraph (most often at its end) keeps their place.
// (Someone typing in the words before it lands just after the chip.)
//
// Reads a JSON array of { state, updates, edits } on stdin (base64 Yjs
// updates; state may be null). Each edit is { path, start, length, text,
// node: { type, attrs } }: the text block's path, the UTF-16 offset and length
// of the words in it (a chip or line break counts as one), the words expected
// there, and the chip. Edits in one block must not overlap.
//
// Writes a JSON array of { update, state, body, linked } on stdout: the change
// alone, the whole document after it, its TipTap JSON, and how many edits
// were made (an edit whose words aren't there any more is skipped).
import { yXmlFragmentToProsemirrorJSON } from "y-prosemirror";
import * as Y from "yjs";
import { FRAGMENT, readStdinJSON } from "./schema.mjs";

const toBase64 = (bytes) => Buffer.from(bytes).toString("base64");

const blockAt = (fragment, path) =>
  path.reduce((node, i) => (node ? node.get(i) : null), fragment);

/** The child of `block` holding offset `start`, and where it starts. */
const childAt = (block, start) => {
  let pos = 0;
  for (let index = 0; index < block.length; index++) {
    const child = block.get(index);
    const size = child instanceof Y.XmlText ? child.length : 1;
    if (start < pos + size) return { child, index, offset: start - pos };
    pos += size;
  }
  return null;
};

/** The words of a Yjs text, without its formatting. */
const plainText = (ytext) =>
  ytext
    .toDelta()
    .map((op) => (typeof op.insert === "string" ? op.insert : ""))
    .join("");

/** The formatted runs of text from 0 to `end`, as a Yjs delta. */
const deltaBefore = (ytext, end) => {
  const out = [];
  let pos = 0;
  for (const op of ytext.toDelta()) {
    if (pos >= end || typeof op.insert !== "string") break;
    const insert = op.insert.slice(0, end - pos);
    out.push(
      op.attributes ? { insert, attributes: op.attributes } : { insert },
    );
    pos += op.insert.length;
  }
  return out;
};

const chipFor = ({ type, attrs }) => {
  const chip = new Y.XmlElement(type);
  Object.entries(attrs).forEach(([key, value]) => {
    if (value !== null) chip.setAttribute(key, value);
  });
  return chip;
};

/** Makes one edit; false when the expected words aren't there. */
const link = (fragment, { path, start, length, text, node }) => {
  const block = blockAt(fragment, path);
  if (!(block instanceof Y.XmlElement)) return false;
  const found = childAt(block, start);
  if (!found || !(found.child instanceof Y.XmlText)) return false;
  const { child: ytext, index, offset } = found;
  if (plainText(ytext).slice(offset, offset + length) !== text) return false;

  // Keep the words after the chip where they are (even none, so a caret at
  // the end of the run stays after the chip); move the ones before.
  const head = deltaBefore(ytext, offset);
  ytext.delete(0, offset + length);
  const moved = [];
  if (head.length) {
    const headText = new Y.XmlText();
    headText.applyDelta(head);
    moved.push(headText);
  }
  block.insert(index, [...moved, chipFor(node)]);
  return true;
};

const entries = await readStdinJSON();
const results = entries.map(({ state, updates, edits }) => {
  const doc = new Y.Doc();
  [state, ...updates]
    .filter(Boolean)
    .forEach((update) => Y.applyUpdate(doc, Buffer.from(update, "base64")));
  const before = Y.encodeStateVector(doc);
  const fragment = doc.getXmlFragment(FRAGMENT);
  // Last first, so the offsets of earlier edits in a block still hold.
  const ordered = [...edits].sort(
    (a, b) =>
      JSON.stringify(a.path).localeCompare(JSON.stringify(b.path)) ||
      b.start - a.start,
  );
  let linked = 0;
  doc.transact(() => {
    ordered.forEach((edit) => {
      if (link(fragment, edit)) linked += 1;
    });
  });
  return {
    update: toBase64(Y.encodeStateAsUpdate(doc, before)),
    state: toBase64(Y.encodeStateAsUpdate(doc)),
    body: yXmlFragmentToProsemirrorJSON(fragment),
    linked,
  };
});
process.stdout.write(JSON.stringify(results));
