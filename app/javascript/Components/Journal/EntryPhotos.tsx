import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff, Loader2 } from "lucide-react";
import { Client, IJournalEntryPhoto } from "../../Api";
import { announceSessionExpired } from "../../Auth/session";
import { Button } from "../ui";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { cn } from "../../lib/utils";

/**
 * An entry photo as a blob URL. The image needs the sign-in token, so it is
 * fetched rather than linked; the URL is let go when the photo leaves.
 */
const usePhotoUrl = (path: string, token: string | null | undefined) => {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    setUrl(null);
    setFailed(false);
    fetch(`${process.env.API_BASE_URL}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((response) => {
        if (response.status === 401) announceSessionExpired();
        if (!response.ok) throw new Error(String(response.status));
        return response.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, token]);
  return { url, failed };
};

const label = (photo: IJournalEntryPhoto, index: number) =>
  photo.page_number ? `Page ${photo.page_number}` : `Photo ${index + 1}`;

const PhotoImage = ({
  path,
  token,
  alt,
  className,
}: {
  path: string;
  token: string | null | undefined;
  alt: string;
  className?: string;
}) => {
  const { url, failed } = usePhotoUrl(path, token);
  if (failed)
    return (
      <span
        className={cn(
          "flex items-center justify-center text-muted-foreground",
          className,
        )}
      >
        <ImageOff className="h-5 w-5" />
        <span className="sr-only">{alt} couldn't load</span>
      </span>
    );
  if (!url)
    return (
      <span
        className={cn(
          "flex items-center justify-center text-muted-foreground",
          className,
        )}
      >
        <Loader2 className="h-5 w-5 animate-spin" />
      </span>
    );
  return <img src={url} alt={alt} className={className} />;
};

interface EntryPhotosProps {
  gameId: number;
  entryId: number;
  photos: IJournalEntryPhoto[];
  token: string | null | undefined;
  /** A photo was removed; the rest, in order. */
  onChange: (photos: IJournalEntryPhoto[]) => void;
}

/**
 * The notebook pages a journal entry was imported from: a row of thumbnails
 * (scrolls sideways on phones), each opening a larger look with page-to-page
 * arrows and a way to remove a photo.
 */
const EntryPhotos = ({
  gameId,
  entryId,
  photos,
  token,
  onChange,
}: EntryPhotosProps) => {
  const client = Client();
  const [open, setOpen] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const base = `/games/${gameId}/journal_entries/${entryId}/photos`;

  useEffect(() => setConfirming(false), [open]);

  if (photos.length === 0) return null;
  const current = open === null ? null : photos[open];

  const step = (by: number) =>
    setOpen((index) =>
      index === null ? null : (index + by + photos.length) % photos.length,
    );

  const remove = () => {
    if (!current) return;
    setRemoving(true);
    client
      .destroy({
        path: `${base}/${current.id}`,
        token,
        successMessage: "Photo removed",
      })
      .then(() => {
        const rest = photos.filter((photo) => photo.id !== current.id);
        onChange(rest);
        setOpen(
          rest.length === 0 ? null : Math.min(open ?? 0, rest.length - 1),
        );
      })
      .catch(() => undefined)
      .finally(() => setRemoving(false));
  };

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-[18px]">
      <h2 className="flex items-baseline gap-2 font-display text-[19px] font-semibold">
        Notebook pages
        <span className="font-mono text-[12px] font-normal text-muted-foreground">
          {photos.length}
        </span>
      </h2>
      <div className="-mx-[18px] flex gap-[10px] overflow-x-auto px-[18px] pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setOpen(index)}
            className="flex w-[84px] flex-shrink-0 flex-col gap-1 text-left lg:w-auto"
          >
            <PhotoImage
              path={`${base}/${photo.id}`}
              token={token}
              alt={label(photo, index)}
              className="aspect-[3/4] w-full rounded-[8px] border border-border bg-secondary object-cover"
            />
            <span className="font-mono text-[11px] text-muted-foreground">
              {photo.page_number ?? index + 1}
            </span>
          </button>
        ))}
      </div>

      <Dialog
        open={current !== null}
        onOpenChange={(next) => !next && setOpen(null)}
      >
        <DialogContent className="flex max-h-[95dvh] flex-col gap-3 p-3 sm:max-w-3xl sm:p-4">
          {current && (
            <>
              <DialogTitle className="pr-8 font-display text-[17px]">
                {label(current, open ?? 0)}
                <span className="ml-2 font-mono text-[12px] font-normal text-muted-foreground">
                  {(open ?? 0) + 1} / {photos.length}
                </span>
              </DialogTitle>
              <div className="flex min-h-0 flex-grow items-center justify-center overflow-auto">
                <PhotoImage
                  key={current.id}
                  path={`${base}/${current.id}`}
                  token={token}
                  alt={label(current, open ?? 0)}
                  className="max-h-[72dvh] w-auto max-w-full rounded-[6px] object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {photos.length > 1 && (
                  <>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-11 w-11"
                      onClick={() => step(-1)}
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-11 w-11"
                      onClick={() => step(1)}
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </Button>
                  </>
                )}
                <div className="ml-auto flex items-center gap-2">
                  {confirming ? (
                    <>
                      <Button
                        variant="ghost"
                        className="min-h-11"
                        onClick={() => setConfirming(false)}
                      >
                        Keep
                      </Button>
                      <Button
                        variant="destructive"
                        className="min-h-11"
                        disabled={removing}
                        onClick={remove}
                      >
                        {removing && (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        Remove photo
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="ghost"
                      className="min-h-11 text-muted-foreground"
                      onClick={() => setConfirming(true)}
                    >
                      Remove…
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EntryPhotos;
