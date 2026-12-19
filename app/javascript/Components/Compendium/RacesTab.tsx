import React, { useEffect, useRef, useState } from "react";
import { Client, IRaceType, IPaginationType } from "../../Api";
import { useAuth } from "../../Auth";
import { useError } from "../../Errors";
import { Input, Button } from "../ui";
import { Search, Loader2, Plus } from "lucide-react";
import { cn } from "../../lib/utils";
import HomebrewMark from "../Shared/HomebrewMark";

// Phones keep name, size and speed; category and source join on wider screens.
const cols =
  "grid grid-cols-[1fr_64px_44px] gap-3 sm:grid-cols-[2fr_1.1fr_1fr_0.6fr_1.5fr]";
const WIDE = "hidden sm:block";

interface RacesTabProps {
  onSelect: (r: IRaceType) => void;
  selectedId?: number | null;
  /** The campaign whose homebrew races to include. */
  gameId?: number | null;
  /** Bumped after a homebrew save so the list refetches. */
  version?: number;
  /** Add a homebrew race; missing when no campaign is picked. */
  onNew?: () => void;
}

const RacesTab = ({
  onSelect,
  selectedId,
  gameId,
  version,
  onNew,
}: RacesTabProps) => {
  const [races, setRaces] = useState<IRaceType[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<IPaginationType>({
    data: [],
    pages: 0,
  });
  const [search, setSearch] = useState("");
  const auth = useAuth();
  const client = Client();
  const errors = useError();
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();

  const fetchRaces = (page = 1, name = search) => {
    setLoading(true);
    let path = `/races?page=${page}`;
    if (gameId) path += `&game_id=${gameId}`;
    if (name) path += `&name=${encodeURIComponent(name)}`;
    client
      .get({ path, token: auth.getToken() })
      .then((res) => {
        const { data, ...rest } = res;
        setRaces(data);
        setPagination(rest);
        setLoading(false);
      })
      .catch((e) => errors.setError(e));
  };

  useEffect(() => {
    fetchRaces(pagination.page || 1);
  }, [gameId, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => fetchRaces(1, e.target.value), 300);
  };

  const page = pagination.page || 1;
  const totalPages = pagination.pages || 0;

  return (
    <div className="flex min-h-0 flex-grow flex-col gap-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-grow">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search races…"
            value={search}
            onChange={onSearch}
            className="min-h-[40px] pl-9"
          />
        </div>
        {onNew && (
          <Button
            type="button"
            variant="outline"
            className="min-h-[40px] flex-shrink-0 gap-1 px-3"
            onClick={onNew}
            title="Add a homebrew race to this campaign"
          >
            <Plus className="h-4 w-4" />
            Homebrew
          </Button>
        )}
      </div>

      <div className="flex min-h-0 flex-grow flex-col overflow-hidden rounded-2xl border border-border bg-card">
        <div className={`${cols} border-b border-hairline px-[14px] py-3`}>
          {["Name", "Category", "Size", "Speed", "Source"].map((h) => (
            <span
              key={h}
              className={cn(
                "font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground",
                (h === "Category" || h === "Source") && WIDE,
              )}
            >
              {h}
            </span>
          ))}
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : (
          <div className="min-h-0 flex-grow overflow-y-auto">
            {races.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelect(r)}
                className={cn(
                  `${cols} w-full items-center px-[14px] py-[12px] text-left`,
                  selectedId === r.id
                    ? "bg-proficiency-soft"
                    : "hover:bg-secondary",
                )}
              >
                <span className="min-w-0 text-[14px] font-semibold">
                  {r.name}
                  {r.game_id && <HomebrewMark />}
                </span>
                <span className={cn("text-[13px] text-foreground-2", WIDE)}>
                  {r.category}
                </span>
                <span className="text-[13px] text-foreground-2">{r.size}</span>
                <span className="font-mono text-[13px]">{r.speed}</span>
                <span
                  className={cn(
                    "truncate text-[12px] text-muted-foreground",
                    WIDE,
                  )}
                >
                  {r.source}
                </span>
              </button>
            ))}
            {races.length === 0 && (
              <p className="py-10 text-center text-[13px] text-muted-foreground">
                No races.
              </p>
            )}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => fetchRaces(page - 1)}
          >
            Previous
          </Button>
          <span className="font-mono text-[12px] text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page === totalPages}
            onClick={() => fetchRaces(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
};

export default RacesTab;
