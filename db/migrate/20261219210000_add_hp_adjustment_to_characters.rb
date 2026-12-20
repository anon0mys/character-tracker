# A lasting change to max HP that the level formula can't know about: rolled
# hit points, the Tough feat, a Hill Dwarf's extra point per level. Unlike
# max_hitpoints_bonus (Aid and the like), a long rest leaves it alone.
class AddHpAdjustmentToCharacters < ActiveRecord::Migration[6.1]
  def change
    add_column :characters, :hp_adjustment, :integer, default: 0, null: false
  end
end
