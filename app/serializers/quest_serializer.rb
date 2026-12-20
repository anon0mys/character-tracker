class QuestSerializer < Blueprinter::Base
  identifier :id

  fields :game_id, :name, :status, :description, :reward, :giver_id, :location_id, :created_at, :updated_at

  field(:giver_name) { |quest| quest.giver&.name }
  field(:location_name) { |quest| quest.location&.name }
end
