"use client";

import Image from "next/image";
import { useAuth } from "@/context/auth-context";

export function TopNav() {
  const { user, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[var(--background)]/85 backdrop-blur-2xl">
      {/* Top shimmer line */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent"
      />

      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-gradient-to-br from-cyan-500/25 to-violet-500/20 shadow-[0_0_12px_-3px_rgba(34,211,238,0.35)]">
            <svg
              className="h-4 w-4 text-cyan-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.75}
              aria-hidden
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </div>
          <span className="text-gradient-animate text-base font-semibold tracking-tight">
            TruthLens AI
          </span>
        </div>

        {/* User controls */}
        <div className="flex items-center gap-3">
          {user?.displayName && (
            <span className="hidden text-xs text-zinc-500 sm:block">
              {user.displayName}
            </span>
          )}

          {user?.photoURL ? (
            <Image
              src={user.photoURL}
              alt={user.displayName ?? "Profile"}
              width={32}
              height={32}
              className="rounded-full ring-2 ring-cyan-400/30"
            />
          ) : (
            <div
              className="h-8 w-8 rounded-full bg-gradient-to-br from-cyan-500/30 to-violet-500/30 ring-2 ring-violet-500/25"
              aria-hidden
            />
          )}

          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-400 transition-all hover:border-cyan-500/40 hover:text-white"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
