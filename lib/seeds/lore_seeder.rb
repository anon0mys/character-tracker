module Seeds
  # Loads the compendium's Lore from lib/seeds/lore/*.md. Idempotent: matches
  # on slug, and removes entries that are no longer in the files. Campaigns'
  # homebrew lore is never touched.
  #
  # Each file is one category:
  #
  #   ---
  #   category: The Nine Hells
  #   order: 3
  #   ---
  #
  #   # Avernus
  #   summary: The first layer, a red wasteland and the Blood War's front line.
  #   aliases: First Layer        (optional, comma-separated, searched)
  #   slug: avernus               (optional; defaults to the parameterized name, minus a leading "the-")
  #
  #   Markdown body, with ## headings and below...
  #
  # The text is original to this app (not copied from the books), so every
  # entry's source is "Original summary".
  class LoreSeeder
    DIR = Rails.root.join("lib/seeds/lore")
    SOURCE = "Original summary".freeze
    FRONT_MATTER = /\A---\n(.*?)\n---\n/m
    META = /\A(summary|aliases|slug):\s*(.*)\z/

    def self.call = new.call

    def call
      slugs = entries.each_with_index.map do |entry, position|
        LoreEntry.core.find_or_initialize_by(slug: entry[:slug]).update!(**entry, position:, source: SOURCE)
        entry[:slug]
      end
      LoreEntry.core.where.not(slug: slugs).delete_all
      slugs.size
    end

    def entries
      files.flat_map { |meta, text| parse(meta["category"], text) }
    end

    private

    # [[front matter, rest of file], ...] in the files' `order`.
    def files
      files = Dir[DIR.join("*.md")].map do |path|
        match = File.read(path).match(FRONT_MATTER) or raise "#{path}: missing front matter"
        [YAML.safe_load(match[1]), match.post_match]
      end
      files.sort_by { |meta, _| meta["order"].to_i }
    end

    def parse(category, text)
      text.split(/^# /).map(&:strip).reject(&:empty?).map do |chunk|
        name, *lines = chunk.lines.map(&:rstrip)
        meta = take_meta(lines)
        { name: name.strip, slug: meta[:slug].presence || name.parameterize.delete_prefix("the-"), category:,
          summary: meta[:summary].to_s, aliases: meta[:aliases].to_s, body: lines.join("\n").strip }
      end
    end

    # Shifts the `key: value` lines under an entry's heading off `lines`.
    def take_meta(lines)
      meta = {}
      while (match = lines.first&.match(META))
        meta[match[1].to_sym] = match[2].strip
        lines.shift
      end
      meta
    end
  end
end
