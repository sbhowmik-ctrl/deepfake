"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

const features = [
  { icon: "🧠", label: "Neural AI" },
  { icon: "⚡", label: "Instant results" },
  { icon: "🔒", label: "Stays private" },
];

export default function LoginPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)]">
        <div className="relative h-11 w-11">
          <div className="animate-spin-slow absolute inset-0 rounded-full border-2 border-transparent border-t-cyan-400" />
          <div className="animate-spin-rev absolute inset-0 rounded-full border-2 border-transparent border-b-violet-500/60" />
        </div>
      </div>
    );
  }

  if (user) return null;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--background)] px-4 py-16">
      {/* Floating decorative rings */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="animate-float absolute left-[8%] top-[18%] h-28 w-28 rounded-full border border-cyan-500/10" />
        <div className="animate-float-b absolute right-[10%] top-[22%] h-20 w-20 rounded-full border border-violet-500/10" />
        <div className="animate-float absolute bottom-[22%] left-[6%] h-20 w-20 rounded-full border border-cyan-400/[0.08]" />
        <div className="animate-float-b absolute bottom-[18%] right-[8%] h-36 w-36 rounded-full border border-violet-400/[0.07]" />
        {/* Horizontal accent lines */}
        <div className="absolute left-0 top-[32%] h-px w-[18%] bg-gradient-to-r from-transparent to-cyan-500/20" />
        <div className="absolute right-0 bottom-[32%] h-px w-[18%] bg-gradient-to-l from-transparent to-violet-500/20" />
      </div>

      {/* Card */}
      <div className="animate-slide-up relative w-full max-w-sm">
        {/* Animated gradient border */}
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-[1px] rounded-2xl opacity-70"
          style={{
            background:
              "linear-gradient(135deg, rgba(34,211,238,0.4) 0%, rgba(167,139,250,0.25) 50%, rgba(34,211,238,0.15) 100%)",
            WebkitMask:
              "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
            WebkitMaskComposite: "xor",
            maskComposite: "exclude",
            padding: "1px",
          }}
        />

        <div className="card-3d relative overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-900/70 p-8 shadow-[0_0_80px_-20px_rgba(34,211,238,0.2)] backdrop-blur-2xl">
          {/* Top shine line */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/35 to-transparent"
          />

          {/* Scan sweep line */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-400/20 to-transparent"
            style={{ animation: "scan-sweep 5s ease-in-out infinite" }}
          />

          {/* Logo mark */}
          <div className="mb-7 flex flex-col items-center gap-3 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-cyan-500/20 to-violet-500/20 shadow-[0_0_28px_-6px_rgba(34,211,238,0.4)]">
              <svg
                className="h-7 w-7 text-cyan-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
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
            <div>
              <h1 className="text-gradient-animate text-2xl font-bold tracking-tight">
                TruthLens AI
              </h1>
              <p className="mt-1.5 text-sm text-zinc-500">
                Detect deepfakes with neural intelligence
              </p>
            </div>
          </div>

          {/* Sign-in button */}
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="group relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-xl border border-white/10 bg-zinc-800/80 py-3.5 text-sm font-medium text-zinc-100 shadow-inner transition-all duration-300 hover:border-cyan-500/40 hover:bg-zinc-800 hover:shadow-[0_0_28px_-6px_rgba(34,211,238,0.4)]"
          >
            {/* Shimmer sweep */}
            <span
              aria-hidden
              className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.06] to-transparent transition-transform duration-700 group-hover:translate-x-full"
            />
            <GoogleIcon />
            <span className="relative">Continue with Google</span>
          </button>

          {/* Feature pills */}
          <div className="mt-6 flex items-center justify-center gap-5">
            {features.map((f) => (
              <div key={f.label} className="flex flex-col items-center gap-1">
                <span className="text-lg leading-none">{f.icon}</span>
                <span className="text-[10px] text-zinc-600">{f.label}</span>
              </div>
            ))}
          </div>

          {/* Bottom shine line */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-violet-400/20 to-transparent"
          />
        </div>
      </div>

      <p className="mt-5 text-center text-xs text-zinc-700">
        Images are analyzed securely and never shared with third parties.
      </p>
    </div>
  );
}
