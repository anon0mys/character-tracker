// Reads the current text of journal entries from their Yjs state, including
// edits no client has snapshotted yet.
//
// Reads a JSON array of { state, updates } on stdin (base64 Yjs updates;
// state may be null) and writes a JSON array of TipTap docs on stdout.
import { yXmlFragmentToProsemirrorJSON } from "y-prosemirror";
import * as Y from "yjs";
import { FRAGMENT, readStdinJSON } from "./schema.mjs";

const entries = await readStdinJSON();
const bodies = entries.map(({ state, updates }) => {
  const doc = new Y.Doc();
  [state, ...updates]
    .filter(Boolean)
    .forEach((update) => Y.applyUpdate(doc, Buffer.from(update, "base64")));
  return yXmlFragmentToProsemirrorJSON(doc.getXmlFragment(FRAGMENT));
});
process.stdout.write(JSON.stringify(bodies));
