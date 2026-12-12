import { Mark, mergeAttributes } from "@tiptap/core";

/** The mark's name; the server (JournalImportant) looks for it in the body. */
export const IMPORTANT = "important";

/** How a marked passage looks in the editor. */
export const IMPORTANT_CLASS =
  "rounded-[3px] border-b-2 border-proficiency bg-proficiency-soft px-[2px] text-foreground [box-decoration-break:clone]";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    important: {
      /** Marks the selection as worth remembering, or unmarks it. */
      toggleImportant: () => ReturnType;
    };
  }
}

/**
 * Marks a passage of a journal entry as important. Every marked passage shows
 * under "Things to remember" on the campaign's journal.
 */
export const Important = Mark.create({
  name: IMPORTANT,
  // Typing at the end of a marked passage doesn't extend it.
  inclusive: false,

  parseHTML() {
    return [{ tag: "mark[data-important]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "mark",
      mergeAttributes(HTMLAttributes, {
        "data-important": "",
        class: IMPORTANT_CLASS,
      }),
      0,
    ];
  },

  addCommands() {
    return {
      toggleImportant:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
    };
  },

  addKeyboardShortcuts() {
    return { "Mod-Shift-i": () => this.editor.commands.toggleImportant() };
  },
});
