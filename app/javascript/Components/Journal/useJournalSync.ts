import { useEffect, useState } from "react";
import * as Y from "yjs";
import { yXmlFragmentToProsemirrorJSON } from "y-prosemirror";
import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from "y-protocols/awareness";
import { cableFor, fromBase64, toBase64 } from "./cable";

const REMOTE = "remote";
const SNAPSHOT_DEBOUNCE_MS = 2000;

type SyncStatus = "connecting" | "live" | "offline";

interface SyncedDoc {
  doc: Y.Doc;
  awareness: Awareness;
}

/** The entry was deleted while open; mergedInto is where its text went. */
interface Gone {
  mergedInto: number | null;
}

/**
 * Binds a fresh Y.Doc to JournalEntryChannel and returns it once the server's
 * state has been applied. The server logs every update with a per-entry seq;
 * this client posts a snapshot 2s after it edits, covering every seq up to its
 * contiguous watermark, so the server can drop those log rows.
 *
 * When the server replaces the whole document (a merge) it sends "reset": this
 * drops the doc without snapshotting it and joins again with a fresh one. When
 * the entry is deleted it sends "gone", returned as `gone`.
 */
const useJournalSync = (entryId: number, token: string | null) => {
  const [synced, setSynced] = useState<SyncedDoc | null>(null);
  const [status, setStatus] = useState<SyncStatus>("connecting");
  const [gone, setGone] = useState<Gone | null>(null);
  /** Bumped by a "reset" to rebuild the doc from the server's new state. */
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    if (!token) return;
    setGone(null);
    const doc = new Y.Doc();
    const awareness = new Awareness(doc);
    const clientId = `${doc.clientID}-${Math.random().toString(36).slice(2)}`;
    const seen = new Set<number>();
    const knownPeers = new Set<string>();
    let watermark = 0;
    let snapshotTimer: ReturnType<typeof setTimeout> | undefined;
    /** The server's copy replaced or deleted this doc: never snapshot it. */
    let discarded = false;

    const markSeen = (seq: number) => {
      seen.add(seq);
      while (seen.has(watermark + 1)) seen.delete(++watermark);
    };

    // Rejoining re-sends the whole state; Yjs merges it into this same doc, so
    // the editor stays put. Used when a peer's edit was too big to broadcast.
    const join = () =>
      cableFor(token).subscriptions.create(
        { channel: "JournalEntryChannel", entry_id: entryId },
        {
          connected: () => setStatus("live"),
          disconnected: () => setStatus("offline"),
          rejected: () => setStatus("offline"),
          received: (msg: any) => {
            if (msg.type === "init") {
              if (msg.state) Y.applyUpdate(doc, fromBase64(msg.state), REMOTE);
              watermark = Math.max(watermark, msg.compacted_through);
              msg.updates.forEach(([seq, update]: [number, string]) => {
                Y.applyUpdate(doc, fromBase64(update), REMOTE);
                markSeen(seq);
              });
              setSynced((current) =>
                current?.doc === doc ? current : { doc, awareness },
              );
              sendAwareness();
            } else if (msg.type === "update") {
              if (msg.from !== clientId)
                Y.applyUpdate(doc, fromBase64(msg.update), REMOTE);
              markSeen(msg.seq);
            } else if (msg.type === "resync") {
              if (msg.from === clientId) markSeen(msg.seq);
              else {
                subscription.unsubscribe();
                subscription = join();
              }
            } else if (msg.type === "reset") {
              discarded = true;
              setGeneration((g) => g + 1);
            } else if (msg.type === "gone") {
              discarded = true;
              clearTimeout(snapshotTimer);
              setGone({ mergedInto: msg.merged_into ?? null });
            } else if (msg.type === "awareness" && msg.from !== clientId) {
              applyAwarenessUpdate(awareness, fromBase64(msg.update), REMOTE);
              if (!knownPeers.has(msg.from)) {
                knownPeers.add(msg.from);
                sendAwareness();
              }
            }
          },
        },
      );
    let subscription = join();

    const sendAwareness = () =>
      subscription.perform("awareness", {
        update: toBase64(encodeAwarenessUpdate(awareness, [doc.clientID])),
        from: clientId,
      });

    const snapshotNow = () => {
      clearTimeout(snapshotTimer);
      snapshotTimer = undefined;
      subscription.perform("snapshot", {
        state: toBase64(Y.encodeStateAsUpdate(doc)),
        body: yXmlFragmentToProsemirrorJSON(doc.getXmlFragment("default")),
        through_seq: watermark,
      });
    };

    const onDocUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === REMOTE || discarded) return;
      subscription.perform("update", {
        update: toBase64(update),
        from: clientId,
      });
      clearTimeout(snapshotTimer);
      snapshotTimer = setTimeout(snapshotNow, SNAPSHOT_DEBOUNCE_MS);
    };

    const onAwarenessUpdate = (_changes: unknown, origin: unknown) => {
      if (origin !== REMOTE) sendAwareness();
    };

    const flushOnHide = () => snapshotTimer && !discarded && snapshotNow();

    doc.on("update", onDocUpdate);
    awareness.on("update", onAwarenessUpdate);
    window.addEventListener("pagehide", flushOnHide);

    return () => {
      window.removeEventListener("pagehide", flushOnHide);
      if (snapshotTimer && !discarded) snapshotNow();
      clearTimeout(snapshotTimer);
      removeAwarenessStates(awareness, [doc.clientID], "local");
      doc.off("update", onDocUpdate);
      awareness.off("update", onAwarenessUpdate);
      subscription.unsubscribe();
      setSynced(null);
      setStatus("connecting");
      awareness.destroy();
      doc.destroy();
    };
  }, [entryId, token, generation]);

  return { synced, status, gone };
};

export default useJournalSync;
export type { Gone, SyncStatus, SyncedDoc };
