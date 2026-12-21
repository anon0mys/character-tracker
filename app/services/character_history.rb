# The sheet history. Every save to a character (and to its resources, feats
# and items) is captured into a batch; when the batch closes, each character
# it touched gets one CharacterChange. An API request is one batch, so a rest,
# a level-up or an item handed over reads as one line, and a party rest gives
# each character its own entry.
#
#   CharacterHistory.batch(by: user) { ... }   # ApiController wraps each request
#   CharacterHistory.label(character, kind: "rest", summary: [...])
#
# Saves outside any batch (console, jobs) are recorded on their own.
class CharacterHistory
  # Repeated plain edits by the same person (tapping HP down a few times)
  # fold into one entry if they come this close together.
  COALESCE_WITHIN = 5.minutes
  CHARACTER_IGNORED = %w[archetype_id race_id background_id current_spell_list_id].freeze

  Entry = Struct.new(:character_id, :ops, :kind, :summary, :meta, keyword_init: true)

  class << self
    def batch(by: nil)
      return yield if Current.history # nested: the outer batch records

      begin
        history = Current.history = new(by)
        result = yield
        history.flush!
        result
      ensure
        Current.history = nil
      end
    end

    def capture(record, action)
      return if record.is_a?(Character) && action != :update

      current = Current.history
      if current
        current.capture(record, action)
      else
        batch { Current.history.capture(record, action) }
      end
    end

    # Names what the open batch is doing to this character. Without a batch
    # there's nothing to name, so this is a no-action.
    def label(character, kind:, summary: nil, **meta)
      Current.history&.label(character.id, kind:, summary:, meta:)
    end
  end

  def initialize(by)
    @by = by
    @entries = {}
  end

  def capture(record, action)
    op_hash = build_op(record, action)
    return if op_hash.nil?

    Array(record.history_character_ids(action)).compact.uniq.each do |character_id|
      merge_op(entry_for(character_id).ops, op_hash.deep_dup)
    end
  end

  def label(character_id, kind:, summary:, meta:)
    entry = entry_for(character_id)
    entry.kind = kind
    entry.summary = Array(summary) if summary
    entry.meta.merge!(meta.stringify_keys)
  end

  def flush!
    live = Character.where(id: @entries.keys).pluck(:id).to_set
    user = by_user
    @entries.each_value do |entry|
      next unless live.include?(entry.character_id)
      next if entry.ops.empty? && entry.kind.nil?

      save_entry(entry, user)
    end
  end

  private

  def by_user
    @by.respond_to?(:call) ? @by.call : @by
  rescue StandardError
    nil
  end

  def entry_for(character_id)
    @entries[character_id] ||= Entry.new(character_id:, ops: [], kind: nil, summary: nil, meta: {})
  end

  def build_op(record, action)
    base = { "model" => record.class.name, "id" => record.id, "op" => action.to_s }
    case action
    when :update
      changes = record.saved_changes.except(*TracksCharacterHistory::IGNORED)
      changes = changes.except(*CHARACTER_IGNORED) if record.is_a?(Character)
      return nil if changes.empty?

      base.merge("changes" => changes.transform_values { |pair| pair.map(&:as_json) },
        "names" => record.history_names)
    else
      base.merge("attrs" => record.history_attributes, "names" => record.history_names)
    end
  end

  # One action per row per entry: later saves to the same row fold into it.
  def merge_op(ops, incoming)
    existing = ops.find { |o| o["model"] == incoming["model"] && o["id"] == incoming["id"] }
    return ops << incoming if existing.nil?

    merged = fold(existing, incoming)
    ops.delete(existing)
    ops << merged if merged
  end

  def fold(first, second)
    case [first["op"], second["op"]]
    when %w[create update]
      first.merge("attrs" => first["attrs"].merge(second["changes"].transform_values(&:last)),
        "names" => second["names"])
    when %w[create destroy] then nil
    when %w[update update] then fold_updates(first, second)
    else second
    end
  end

  def fold_updates(first, second)
    changes = first["changes"].dup
    second["changes"].each do |key, (before, after)|
      changes[key] = [changes.key?(key) ? changes[key].first : before, after]
    end
    changes.reject! { |_, (before, after)| before == after }
    return nil if changes.empty?

    second.merge("changes" => changes)
  end

  def save_entry(entry, user)
    kind = entry.kind || CharacterHistorySummary.infer_kind(entry.ops)
    return if coalesce(entry, kind, user)
    return if entry.ops.empty? && entry.summary.blank?

    CharacterChange.create!(
      character_id: entry.character_id, user:, kind:, ops: entry.ops, meta: entry.meta,
      summary: entry.summary.presence || CharacterHistorySummary.new(entry.character_id, entry.ops).lines
    )
  end

  # Fold a plain edit into the character's previous entry when it's the same
  # person changing the same fields moments later.
  def coalesce(entry, kind, user)
    return false unless %w[edit hp].include?(kind) && entry.kind.nil? && only_character_updates?(entry.ops)

    previous = CharacterChange.where(character_id: entry.character_id).latest_first.first
    return false unless mergeable?(previous, kind, user, entry.ops)

    fold_into(previous, entry.ops.first)
    true
  end

  # An edit that lands back where it started removes the entry.
  def fold_into(previous, incoming)
    ops = []
    merge_op(ops, previous.ops.first.deep_dup)
    merge_op(ops, incoming.deep_dup)
    return previous.destroy! if ops.empty?

    previous.update!(ops:, summary: CharacterHistorySummary.new(previous.character_id, ops).lines)
  end

  def mergeable?(previous, kind, user, ops)
    previous && !previous.undone? && previous.kind == kind && previous.user_id == user&.id &&
      previous.updated_at > COALESCE_WITHIN.ago && only_character_updates?(previous.ops) &&
      previous.ops.first["changes"].keys.sort == ops.first["changes"].keys.sort
  end

  def only_character_updates?(ops)
    ops.size == 1 && ops.first["model"] == "Character" && ops.first["op"] == "update"
  end
end
