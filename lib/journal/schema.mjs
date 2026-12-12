// The journal editor's schema, for scripts that read or write its Yjs state.
// Must match JournalEditor.tsx: StarterKit, the `important` mark
// (important.ts) and the two mention nodes (mentions.ts).
import { Mark, getSchema } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Mention from "@tiptap/extension-mention";

const mentionNode = (name) =>
  Mention.extend({
    name,
    addAttributes: () => ({
      id: { default: null },
      type: { default: null },
      label: { default: null },
    }),
  });

const Important = Mark.create({ name: "important", inclusive: false });

export const schema = getSchema([
  StarterKit.configure({ history: false }),
  Important,
  mentionNode("personMention"),
  mentionNode("thingMention"),
]);

// TipTap's Collaboration default; the editor opens blank under any other name.
export const FRAGMENT = "default";

export const readStdinJSON = async () => {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  return JSON.parse(input);
};
