class JournalRecap
  # The JSON Claude answers with, per kind of recap (JournalRecap#kind).
  module Schemas
    def self.passages_schema(description)
      {
        type: "array", description:,
        items: {
          type: "object", additionalProperties: false, required: %w[text entries],
          properties: { text: { type: "string" }, entries: { type: "array", items: { type: "integer" } } }
        }
      }
    end

    def self.object(properties)
      { type: "object", additionalProperties: false, required: properties.keys.map(&:to_s), properties: }
    end

    ALL = {
      "JournalEntry" => object(summary: { type: "string" }),
      "Game" => object(
        summary: { type: "string", description: "Two or three sentences: where the story stands now" },
        paragraphs: passages_schema("The story so far, in order"),
        threads: passages_schema("Unresolved threads: open questions, promises, debts, enemies at large"),
        entry_recaps: {
          type: "array",
          items: object(entry: { type: "integer" }, summary: { type: "string" }),
        },
      ),
      "Character" => object(
        summary: { type: "string", description: "One or two sentences: who they have been in the story" },
        paragraphs: passages_schema("Their part in the story, in order"),
        threads: passages_schema("Their unfinished business"),
      ),
    }.freeze

    def self.for(kind)
      ALL.fetch(kind)
    end
  end
end
