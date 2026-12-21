Rails.application.routes.draw do
  root to: "home#index"

  devise_for :admin_users, ActiveAdmin::Devise.config
  ActiveAdmin.routes(self)

  scope :api, defaults: { format: :json } do
    scope :v1 do
      devise_for :users, controllers: {
                           sessions: :sessions,
                           registrations: :registrations,
                         },
        path_names: { sign_in: :login, sign_out: :logout }
    end
  end

  namespace :api do
    namespace :v1 do
      resources :characters, only: %i[index show create update destroy] do
        resources :attacks, only: %i[index create update destroy]
        resources :character_trackers, only: %i[index create update destroy], path: "trackers",
          controller: "character/trackers"
        resources :spell_lists, only: %i[index create show update destroy] do
          post "/add_spell", to: "spell_lists#add_spell"
        end
        resources :features, only: %i[index create update destroy]
        resources :feats, only: %i[create destroy], controller: "character_feats"
        resources :loadouts, only: %i[index create update destroy] do
          post :activate, on: :member
        end
        resources :level_ups, only: [:update]
        post :rest, to: "characters#rest"
        resources :character_changes, only: [:index], path: "history" do
          post :undo, on: :member
        end
      end
      resources :spells, only: [:index]
      resources :archetypes, only: %i[index show]
      resources :monsters, only: [:index]
      resources :races, only: [:index] do
        get :options, on: :collection
      end
      resources :backgrounds, only: [:index] do
        get :options, on: :collection
      end
      resources :feats, only: [:index]
      resources :rules, only: [:index]
      resources :lore_entries, only: [:index], path: "lore"
      resources :items, only: [:index]
      resources :games, only: %i[index show create update destroy] do
        resources :journal_entries, only: %i[index show create update destroy] do
          post :merge, on: :collection
          resources :photos, only: %i[show create destroy], controller: "journal_entry_photos"
        end
        resources :mentions, only: [:index]
        resources :lore_entries, only: %i[create update destroy], path: "lore", controller: "game_lore_entries"
        resources :archetypes, only: %i[create update destroy], controller: "game_archetypes"
        resources :subclasses, only: %i[create update destroy], controller: "game_subclasses"
        resources :races, only: %i[create update destroy], controller: "game_races"
        resources :monsters, only: %i[create update destroy], controller: "game_monsters"
        resources :spells, only: %i[create update destroy], controller: "game_spells"
        resources :feats, only: %i[create update destroy], controller: "game_feats"
        resources :backgrounds, only: %i[create update destroy], controller: "game_backgrounds"
        resources :items, only: %i[create update destroy], controller: "game_items"
        resources :rules, only: %i[create update destroy], controller: "game_rules"
        resources :journal_mentions, only: [:index]
        resources :untagged_mentions, only: %i[index create]
        get :journal_important, to: "journal_important#index"
        get :recap, to: "recaps#show"
        post :recap, to: "recaps#create"
        post :journal_assist, to: "journal_assist#create"
        post "journal_assist/records", to: "journal_assist#records", as: :journal_assist_records
        resources :holdings, only: %i[index show create update destroy]
        resources :npcs, only: %i[index show create update]
        resources :name_ideas, only: [:create]
        resources :locations, only: %i[index show create update destroy]
        resources :quests, only: %i[index show create update destroy]
        resources :factions, only: %i[index show create update destroy]
        resources :story_arcs, only: %i[index create update destroy] do
          patch :reorder, on: :collection
        end
        resources :members, only: %i[index update destroy], controller: "game_members"
        resources :level_ups, only: %i[index create destroy], controller: "game_level_ups"
        resources :invites, only: %i[index create destroy], controller: "game_invites"
        resources :journal_page_imports, only: %i[index create show update destroy] do
          post :retry, action: :retry_transcription, on: :member
          post :confirm, on: :member
        end
      end
      resources :invites, only: [:show], param: :token do
        post :accept, on: :member
      end
      get "users/me", to: "users#me"
      patch "users/current_character", to: "users#set_current_character"
    end
  end

  get "*path", to: "home#index"
end
