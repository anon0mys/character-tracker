# Live co-editing of one journal entry. Rails never reads the Yjs updates: it
# logs and relays them, and stores the snapshots clients post. Payloads are
# base64 because Action Cable speaks JSON.
#
#   join      → init { state, compacted_through, updates: [[seq, update]] }
#   update    → logged with the next seq, broadcast { update, seq, from }, or
#               { type: "resync", seq, from } when too big to broadcast
#               (Postgres NOTIFY caps payloads); peers then rejoin
#   awareness → cursors and names, relayed only
#   snapshot  → { state, body, through_seq } stored; log compacted; mentions synced
#
# The server also sends { type: "reset" } when the entry's document was
# replaced (a merge), and { type: "gone", merged_into } when it was deleted.
# Edits sent to a deleted entry are dropped.
class JournalEntryChannel < ApplicationCable::Channel
  # Base64 update bytes that fit in a NOTIFY (8000) with room for the envelope.
  MAX_BROADCAST_UPDATE = 6_000

  def subscribed
    entry = find_entry
    return reject unless entry

    stream_for entry
    transmit(init_payload(entry))
  end

  # Tells open editors the entry was deleted, and where its text went if it
  # was merged into another entry.
  def self.announce_gone(entry, merged_into: nil)
    broadcast_to(entry, { type: "gone", merged_into: })
  end

  def update(data)
    entry = find_entry
    return unless entry

    seq = entry.append_update!(decode(data["update"]))
    self.class.relay(entry, data["update"], seq:, from: data["from"])
  end

  # Sends one logged update (base64) to everyone editing the entry.
  def self.relay(entry, update, seq:, from:)
    message = if update.to_s.bytesize > MAX_BROADCAST_UPDATE
                { type: "resync", seq:, from: }
              else
                { type: "update", update:, seq:, from: }
              end
    broadcast_to(entry, message)
  end

  # Cursor and name updates (y-protocols awareness): relayed, never stored.
  def awareness(data)
    entry = find_entry
    return unless entry

    self.class.broadcast_to(entry, { type: "awareness", update: data["update"], from: data["from"] })
  end

  def snapshot(data)
    find_entry&.store_snapshot!(state: decode(data["state"]), body: data["body"] || {},
      through_seq: data["through_seq"])
  end

  private

  def find_entry
    JournalEntry.where(game_id: current_user.games.select(:id)).find_by(id: params[:entry_id])
  end

  def init_payload(entry)
    {
      type: "init",
      state: entry.ydoc_state && encode(entry.ydoc_state),
      compacted_through: entry.compacted_through,
      updates: entry.pending_updates.map { |row| [row.seq, encode(row.payload)] },
    }
  end

  def encode(bytes) = Base64.strict_encode64(bytes)
  def decode(text) = Base64.strict_decode64(text.to_s)
end
