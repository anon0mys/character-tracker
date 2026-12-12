// Turns TipTap JSON bodies into the Yjs state the journal editor loads.
//
// Reads a JSON array of TipTap docs on stdin and writes a JSON array of
// base64 Yjs updates (one per doc, in order) on stdout. Used when the server
// writes journal entries (imports, merges); see JournalEntry#ydoc_state.
import { prosemirrorJSONToYDoc } from "y-prosemirror";
import * as Y from "yjs";
import { FRAGMENT, readStdinJSON, schema } from "./schema.mjs";

const bodies = await readStdinJSON();
const states = bodies.map((body) => {
  schema.nodeFromJSON(body).check(); // throws on a body the editor can't hold
  const doc = prosemirrorJSONToYDoc(schema, body, FRAGMENT);
  return Buffer.from(Y.encodeStateAsUpdate(doc)).toString("base64");
});
process.stdout.write(JSON.stringify(states));
