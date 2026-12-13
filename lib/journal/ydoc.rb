require "open3"

module Journal
  # Converts between TipTap JSON bodies and the Yjs state the journal editor
  # opens, for entries written on the server (imports, merges, linked
  # mentions). The editor reads ydoc_state, not body, so an entry saved with
  # only a body opens blank.
  #
  #   Journal::Ydoc.states_for([body, body])          # => [binary, binary]
  #   Journal::Ydoc.bodies_for([entry])               # => [body], with unsnapshotted edits
  #   Journal::Ydoc.capture(entry)                    # => { state:, updates:, seq: }
  #   Journal::Ydoc.link_mentions([capture], [edits]) # => [{ update:, state:, body:, linked: }]
  module Ydoc
    DIR = Rails.root.join("lib/journal")

    class Error < StandardError; end

    def self.states_for(bodies)
      return [] if bodies.empty?

      run("ydoc_from_body.mjs", bodies).map { |state| Base64.strict_decode64(state) }
    end

    # Each entry's current text: its snapshot plus every logged update after
    # it. An entry with no Yjs state yet gives its stored body.
    def self.bodies_for(entries)
      live = entries.select { |entry| entry.ydoc_state.present? || entry.pending_updates.exists? }
      read = live.empty? ? [] : run("body_from_ydoc.mjs", live.map { |entry| yjs_input(entry) })
      by_id = live.map(&:id).zip(read).to_h
      entries.map { |entry| by_id.fetch(entry.id) { entry.body } }
    end

    # An entry's document as it stands: its snapshot, the updates after it
    # (base64) and the seq they reach, read together under the row lock so
    # no update lands between them. For bodies_from and link_mentions.
    def self.capture(entry)
      entry.with_lock { yjs_input(entry).merge(seq: entry.update_seq) }
    end

    # The text of each capture; one with no Yjs state yet gives the entry's body.
    def self.bodies_from(entries, captures)
      live = entries.zip(captures).select { |_, capture| capture[:state] || capture[:updates].any? }
      read = live.empty? ? [] : run("body_from_ydoc.mjs", live.map { |_, capture| capture.slice(:state, :updates) })
      by_id = live.map { |entry, _| entry.id }.zip(read).to_h
      entries.map { |entry| by_id.fetch(entry.id) { entry.body } }
    end

    # Turns words in each captured document into chips, as the Yjs update a
    # live editor would have sent, so it merges with edits made meanwhile (see
    # link_mentions.mjs for the edits). Returns [{ update:, state:, body:,
    # linked: }]: the change alone, the whole document after it, its body,
    # and how many edits were made.
    def self.link_mentions(captures, edits)
      return [] if captures.empty?

      input = captures.zip(edits).map { |capture, list| capture.slice(:state, :updates).merge(edits: list) }
      run("link_mentions.mjs", input).map do |out|
        { update: Base64.strict_decode64(out["update"]), state: Base64.strict_decode64(out["state"]),
          body: out["body"], linked: out["linked"] }
      end
    end

    def self.yjs_input(entry)
      {
        state: entry.ydoc_state.presence && Base64.strict_encode64(entry.ydoc_state),
        updates: entry.pending_updates.map { |row| Base64.strict_encode64(row.payload) },
      }
    end

    def self.run(script, input)
      out, err, status = Open3.capture3("node", DIR.join(script).to_s, stdin_data: input.to_json,
        chdir: Rails.root.to_s)
      raise Error, "#{script} failed: #{err.strip}" unless status.success?

      JSON.parse(out)
    end
    private_class_method :yjs_input, :run
  end
end
