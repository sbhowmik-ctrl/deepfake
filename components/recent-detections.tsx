"use client";

import Image from "next/image";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import type { HistoryDoc } from "@/lib/history-types";
import { clearDetectionHistory } from "@/lib/persist-detection";
import { useAuth } from "@/context/auth-context";

type Entry = HistoryDoc & { id: string };

function formatDate(ts: Entry["createdAt"]) {
  if (!ts) return "—";
  try {
    return ts.toDate().toLocaleString(undefined, {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return "—";
  }
}

function Skeleton() {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <li
          key={i}
          className="overflow-hidden rounded-xl border border-white/[0.07] bg-zinc-900/40"
        >
          <div className="aspect-square animate-pulse bg-zinc-800/70" />
          <div className="space-y-1.5 p-2.5">
            <div className="mx-auto h-4 w-12 animate-pulse rounded-md bg-zinc-800/70" />
            <div className="mx-auto h-2 w-16 animate-pulse rounded bg-zinc-800/50" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-4 py-14 text-center">
      <div className="rounded-2xl border border-white/[0.07] bg-zinc-900/40 p-6">
        <svg
          className="h-12 w-12 text-zinc-700"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={0.75}
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
          />
        </svg>
      </div>
      <div>
        <p className="font-medium text-zinc-500">No detections yet</p>
        <p className="mt-1 text-xs text-zinc-700">
          Analyze an image to start building your history.
        </p>
      </div>
    </div>
  );
}

function RecentDetectionsList({ userId }: { userId: string }) {
  const [items, setItems] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, "history"),
      where("userId", "==", userId),
      orderBy("createdAt", "desc"),
      limit(24)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setItems(
          snap.docs.map((d) => {
            const data = d.data() as Partial<HistoryDoc>;
            return {
              id: d.id,
              userId: String(data.userId ?? ""),
              imageUrl: String(data.imageUrl ?? ""),
              result: data.result === "REAL" ? "REAL" : "FAKE",
              confidence:
                typeof data.confidence === "number" ? data.confidence : 0,
              createdAt: data.createdAt ?? null,
            };
          })
        );
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error(err);
        setError(err.message || "Could not load history.");
        setLoading(false);
      }
    );

    return () => unsub();
  }, [userId]);

  const handleClear = async () => {
    setClearing(true);
    try {
      await clearDetectionHistory(userId);
      setConfirming(false);
    } catch (err) {
      console.error(err);
    } finally {
      setClearing(false);
    }
  };

  if (loading) return <Skeleton />;

  if (error) {
    return (
      <p className="rounded-xl border border-red-500/25 bg-red-950/25 px-4 py-3 text-sm text-red-300">
        {error}
      </p>
    );
  }

  if (items.length === 0) return <EmptyState />;

  return (
    <div className="flex flex-col gap-4">
      {/* Clear history controls */}
      <div className="flex items-center justify-end">
        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-500 transition-all hover:border-red-500/40 hover:text-red-400"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
              />
            </svg>
            Clear history
          </button>
        ) : (
          <div className="animate-slide-up flex items-center gap-2 rounded-xl border border-red-500/25 bg-red-950/20 px-3 py-2">
            <span className="text-xs text-red-300">
              Delete all {items.length} detection{items.length !== 1 ? "s" : ""}?
            </span>
            <button
              type="button"
              disabled={clearing}
              onClick={() => void handleClear()}
              className="rounded-md bg-red-600/80 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-red-600 disabled:opacity-50"
            >
              {clearing ? "Clearing…" : "Yes, delete"}
            </button>
            <button
              type="button"
              disabled={clearing}
              onClick={() => setConfirming(false)}
              className="rounded-md border border-white/10 px-2.5 py-1 text-[11px] text-zinc-400 transition hover:border-white/20 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {items.map((item) => (
        <li
          key={item.id}
          className="card-3d group overflow-hidden rounded-xl border border-white/[0.08] bg-zinc-900/50 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]"
        >
          {/* Image with scanlines */}
          <div className="scanlines relative aspect-square bg-black/50 flex items-center justify-center">
            {item.imageUrl && !item.imageUrl.startsWith("direct_upload") ? (
              <Image
                src={item.imageUrl}
                alt=""
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                sizes="(max-width: 640px) 50vw, 160px"
                unoptimized
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-zinc-600">
                <svg className="h-8 w-8 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="text-[9px] uppercase tracking-tighter opacity-40">No Preview</span>
              </div>
            )}
            {/* Hover overlay showing verdict */}
            <div className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 transition-opacity duration-300 group-hover:opacity-100 z-10">
              <span
                className={[
                  "rounded-lg px-3 py-1.5 text-xs font-black uppercase tracking-wide",
                  item.result === "FAKE"
                    ? "bg-red-950/90 text-[crimson] ring-1 ring-[crimson]/40"
                    : "bg-emerald-950/90 text-emerald-400 ring-1 ring-emerald-400/35",
                ].join(" ")}
              >
                {item.result}
              </span>
            </div>
          </div>

          <div className="space-y-1.5 p-2.5">
            <div className="flex justify-center">
              <span
                className={[
                  "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                  item.result === "FAKE"
                    ? "bg-red-950/80 text-[crimson] ring-1 ring-red-500/30"
                    : "bg-emerald-950/80 text-emerald-400 ring-1 ring-emerald-500/25",
                ].join(" ")}
              >
                {item.result}
              </span>
            </div>
            {/* Mini confidence bar */}
            <div className="h-1 overflow-hidden rounded-full bg-zinc-800/60">
              <div
                className={[
                  "h-full rounded-full transition-[width] duration-700",
                  item.result === "FAKE"
                    ? "bg-gradient-to-r from-red-800 to-[crimson]"
                    : "bg-gradient-to-r from-emerald-800 to-emerald-400",
                ].join(" ")}
                style={{ width: `${item.confidence}%` }}
              />
            </div>
            <p className="text-center text-[9px] leading-tight text-zinc-600">
              {formatDate(item.createdAt)}
            </p>
          </div>
        </li>
      ))}
      </ul>
    </div>
  );
}

export function RecentDetections() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <section className="mt-12">
      <div className="mb-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-gradient-to-r from-white/[0.06] to-transparent" />
        <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
          <svg
            className="h-3.5 w-3.5 text-cyan-500/60"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          Recent Detections
        </h2>
        <div className="h-px flex-1 bg-gradient-to-l from-white/[0.06] to-transparent" />
      </div>
      <RecentDetectionsList key={user.uid} userId={user.uid} />
    </section>
  );
}