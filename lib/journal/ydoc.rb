require "open3"

module Journal
  # Converts between TipTap JSON bodies and the Yjs state the journal editor
  # opens, for entries written on the server (imports, merges). The editor
  # reads ydoc_state, not body, so an entry saved with only a body opens blank.
  #
  #   Journal::Ydoc.states_for([body, body]) # => [binary, binary]
  #   Journal::Ydoc.bodies_for([entry])      # => [body], with unsnapshotted edits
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
