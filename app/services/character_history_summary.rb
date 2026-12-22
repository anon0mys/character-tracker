# Plain-English lines for a sheet-history entry, from its ops.
class CharacterHistorySummary
  LABELS = {
    "current_hitpoints" => "HP", "temp_hitpoints" => "Temp HP", "max_hitpoints_bonus" => "Max HP bonus",
    "hp_adjustment" => "HP adjustment", "hit_dice_remaining" => "Hit dice left",
    "death_save_successes" => "Death save successes", "death_save_failures" => "Death save failures",
    "ac_bonus" => "AC bonus", "initiative_bonus" => "Initiative bonus", "custom_skills" => "Custom skills",
    "concentration_spell" => "Concentration"
  }.freeze
  HP_FIELDS = %w[current_hitpoints temp_hitpoints max_hitpoints_bonus death_save_successes
                 death_save_failures concentration_spell conditions].freeze
  TEXT_FIELDS = %w[notes trait ideal bond flaw].freeze
  LIST_FIELDS = %w[conditions languages proficiencies expertise].freeze

  def self.infer_kind(ops)
    models = ops.pluck("model").uniq
    return "item" if models == ["Holding"]
    return "resource" if models == ["Character::Tracker"]
    return "feat" if models == ["CharacterFeat"]

    character_fields = ops.select { |o| o["model"] == "Character" }.flat_map { |o| o["changes"].to_h.keys }
    models == ["Character"] && (character_fields - HP_FIELDS).empty? ? "hp" : "edit"
  end

  def self.label(field) = LABELS.fetch(field) { field.humanize }

  def initialize(character_id, ops)
    @character_id = character_id
    @ops = ops
  end

  def lines
    @ops.flat_map { |step| send(:"#{step['model'].demodulize.underscore}_lines", step) }.compact.first(12)
  end

  private

  def character_lines(step)
    step["changes"].flat_map { |field, (before, after)| field_lines(field, before, after) }
  end

  def field_lines(field, before, after)
    return ["Edited #{field}"] if TEXT_FIELDS.include?(field)
    return list_lines(field, Array(before), Array(after)) if LIST_FIELDS.include?(field)
    return slot_lines(before.to_h, after.to_h) if field == "spell_slots_used"
    return concentration_line(before, after) if field == "concentration_spell"
    return ["#{self.class.label(field)} changed"] if before.is_a?(Enumerable) || after.is_a?(Enumerable)

    ["#{self.class.label(field)} #{shown(field, before)} → #{shown(field, after)}"]
  end

  def shown(field, value)
    return "full" if value.nil? && field == "current_hitpoints"

    value.nil? || value == "" ? "—" : value.to_s
  end

  def list_lines(field, before, after)
    noun = field == "conditions" ? "" : " #{self.class.label(field).singularize.downcase}"
    added = (after - before).map { |v| "#{v.to_s.humanize}#{noun} added" }
    removed = (before - after).map { |v| "#{v.to_s.humanize}#{noun} removed" }
    added + removed
  end

  def concentration_line(before, after)
    after.present? ? ["Concentrating on #{after}"] : ["Stopped concentrating on #{before}"]
  end

  def slot_lines(before, after)
    (before.keys | after.keys).sort.filter_map do |key|
      delta = after[key].to_i - before[key].to_i
      next if delta.zero?

      slot = key == "pact" ? "pact slot" : "level #{key} slot"
      slots = delta.abs == 1 ? slot : "#{slot}s"
      delta.positive? ? "Used #{delta} #{slots}" : "#{delta.abs} #{slots} back"
    end
  end

  def tracker_lines(step)
    name = step.dig("names", "name") || step.dig("attrs", "name") || "Resource"
    case step["op"]
    when "create" then ["Added resource #{name}"]
    when "destroy" then ["Removed resource #{name}"]
    else tracker_update_lines(name, step["changes"])
    end
  end

  def tracker_update_lines(name, changes)
    used = changes["current_uses"]
    lines = changes.except("current_uses", "sort_order").keys.map { |f| "#{name}: #{f.humanize.downcase} changed" }
    lines.unshift("#{name}: used #{used.first} → #{used.last}") if used
    lines
  end

  def character_feat_lines(step)
    name = step.dig("names", "feat") || "a feat"
    step["op"] == "destroy" ? ["Lost feat #{name}"] : ["Gained feat #{name}"]
  end

  def holding_lines(step)
    names = step["names"] || {}
    item = names["item"] || "an item"
    case step["op"]
    when "create" then ["Got #{quantity(item, step.dig('attrs', 'quantity'))}"]
    when "destroy" then ["#{quantity(item, step.dig('attrs', 'quantity'))} removed"]
    else holding_update_lines(item, names, step["changes"])
    end
  end

  def holding_update_lines(item, names, changes)
    lines = []
    lines << moved_line(item, names, changes) if changes.key?("holder_id") || changes.key?("holder_type")
    lines << "#{item} ×#{changes['quantity'].first} → ×#{changes['quantity'].last}" if changes["quantity"]
    lines << "#{item}: #{changes['status'].first} → #{changes['status'].last}" if changes["status"]
    lines << "#{item}: notes edited" if changes["notes"]
    lines
  end

  def moved_line(item, names, changes)
    ids = changes["holder_id"] || []
    type_now = changes["holder_type"]&.last || names["holder_type"]
    arrived = type_now == "Character" && (ids.last || names["holder_id"]) == @character_id
    if arrived
      names["from"] ? "Got #{item} from #{names['from']}" : "Got #{item}"
    else
      names["to"] ? "#{item} went to #{names['to']}" : "#{item} put down"
    end
  end

  def quantity(item, count) = count.to_i > 1 ? "#{item} ×#{count}" : item
end
