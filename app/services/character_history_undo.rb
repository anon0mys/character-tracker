# Takes back one sheet-history entry by putting every row it touched back the
# way it was. Only safe while those rows still look the way the entry left
# them; if something changed them since, the undo stops and says what.
# Undoing an undo puts the change back (a redo). A level-up is taken back
# through LevelUpService, so its LevelUp row and any player choice go too.
class CharacterHistoryUndo
  class Error < StandardError; end

  MODELS = %w[Character Character::Tracker CharacterFeat Holding].freeze

  def initialize(change, by:)
    @change = change
    @by = by
  end

  # Why this entry can't be undone right now, or nil if it can.
  def blocker
    return "Already undone" if change.undone?
    return "Taken back with its level-up" if change.kind == "level_up_choice"
    return "Grant the level again instead" if change.final?
    return level_up_blocker if change.kind == "level_up"
    return "Nothing to undo" if change.ops.empty?

    stale_fields.first&.then { |label| "#{label} has changed since" }
  end

  def undo!
    reason = blocker
    raise Error, reason if reason

    return undo_level_up! if change.kind == "level_up"

    CharacterHistory.batch(by:) do
      CharacterChange.transaction do
        change.ops.reverse_each { |step| revert(step) }
        mark_done!
      end
    end
  end

  private

  attr_reader :change, :by

  def level_up_blocker
    level_up = LevelUp.find_by(id: change.level_up_id)
    return "That level-up is gone" unless level_up
    return "Only the latest level-up can be taken back" unless level_up.latest_for_character?
    return "Only the DM can take back a level" unless by&.game_admin?(change.character.game_id)

    nil
  end

  def undo_level_up!
    LevelUpService.new(change.character, by:).undo!(LevelUp.find(change.level_up_id))
  rescue LevelUpService::Error => e
    raise Error, e.message
  end

  def mark_done!
    change.update!(undone_at: Time.current, undone_by: by)
    target = change.kind == "undo" ? CharacterChange.find_by(id: change.meta["reverts_id"]) : nil
    target&.update!(undone_at: nil, undone_by: nil)
    # A redo is final: undo the original again instead.
    CharacterHistory.label(change.character, kind: "undo", reverts_id: change.id, final: target.present?,
      summary: undo_summary(target))
  end

  def undo_summary(redone)
    first = change.summary.first || "a change"
    return ["Redid: #{redone.summary.first}", *redone.summary.drop(1)] if redone&.summary.present?

    ["Undid: #{first}", *change.summary.drop(1)]
  end

  # Labels of rows or fields that no longer match what this entry left behind.
  def stale_fields
    change.ops.flat_map do |step|
      record = find(step)
      case step["op"]
      when "update" then stale_update(step, record)
      when "create" then record.nil? || stale_attrs(step["attrs"], record).any? ? [thing(step)] : []
      when "destroy" then record ? [thing(step)] : []
      end
    end.uniq
  end

  def stale_update(step, record)
    return [thing(step)] if record.nil?

    step["changes"].filter_map do |field, (_, after)|
      next if current(record, field) == after

      step["model"] == "Character" ? CharacterHistorySummary.label(field) : thing(step)
    end
  end

  def stale_attrs(attrs, record)
    attrs.reject { |field, value| current(record, field) == value }.keys
  end

  def current(record, field) = record.public_send(:read_attribute, field).as_json

  def thing(step)
    names = step["names"] || {}
    names["item"] || names["name"] || names["feat"] || step["model"].demodulize.humanize
  end

  def model(step)
    raise Error, "Can't undo #{step['model']}" unless MODELS.include?(step["model"])

    step["model"].constantize
  end

  def find(step) = model(step).find_by(id: step["id"])

  def revert(step)
    case step["op"]
    when "update"
      find(step).update!(step["changes"].transform_values(&:first))
    when "create"
      find(step).destroy!
    when "destroy"
      model(step).create!(step["attrs"].merge("id" => step["id"]))
    end
  rescue ActiveRecord::RecordInvalid => e
    raise Error, "Couldn't undo: #{e.record.errors.full_messages.to_sentence}"
  end
end
