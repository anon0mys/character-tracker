# A piece of setting lore for the compendium (a plane, a layer of the Nine
# Hells, an archdevil, a kind of dragon...), as markdown. Loaded from
# lib/seeds/lore/*.md by Seeds::LoreSeeder; the text is written for this app.
#
# Bodies can link to other entries and to the compendium's SRD records:
#   [Asmodeus](lore:asmodeus)  [Pit Fiend](monster:pit-fiend)  [Plane Shift](spell:Plane Shift)
class LoreEntry < ApplicationRecord
  LINK = /\]\((lore|monster|spell):([^)]+)\)/

  validates :name, :slug, :category, presence: true
  validates :slug, uniqueness: true

  # [[kind, target], ...] for every link in the body.
  def links
    body.scan(LINK)
  end
end
