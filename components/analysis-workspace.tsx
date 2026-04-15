"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/auth-context";
import {
  analyzeBatchWithModalApi,
  type BatchDetectionItem,
} from "@/lib/modal-api";
import {
  saveDetectionHistory,
  uploadDetectionImage,
} from "@/lib/persist-detection";

type AnalysisStatus = "idle" | "loading" | "result" | "error";

const MAX_BATCH = 10;

/** User picks one image (classic gauge) vs several (numbered batch). */
type UploadMode = "single" | "batch";

/** Some Windows / drag sources omit MIME type; fall back on extension. */
function isImageFile(file: File) {
  if (file.type.startsWith("image/")) return true;
  if (file.type !== "" && file.type !== "application/octet-stream") {
    return false;
  }
  return /\.(jpe?g|png|gif|webp|bmp|avif|heic|heif|tif|tiff)$/i.test(
    file.name
  );
}

/* ── SVG circular confidence gauge ─────────────────── */
function ConfidenceGauge({
  confidence,
  label,
}: {
  confidence: number;
  label: "FAKE" | "REAL";
}) {
  const isFake = label === "FAKE";
  const textColor = isFake ? "#dc143c" : "#34d399";
  const gradId = isFake ? "gfake" : "greal";
  const displayValue = Math.round(confidence);

  return (
    <div className="relative flex h-36 w-36 items-center justify-center">
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0"
        style={{ transform: "rotate(-90deg)" }}
        aria-hidden
      >
        <defs>
          {isFake ? (
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#991b1b" />
              <stop offset="100%" stopColor="#dc143c" />
            </linearGradient>
          ) : (
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#065f46" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          )}
        </defs>
        {/* Track */}
        <circle
          cx="60"
          cy="60"
          r="44"
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="8"
        />
        {/* Arc */}
        <circle
          cx="60"
          cy="60"
          r="44"
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="8"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray={`${displayValue} ${100 - displayValue}`}
          style={{
            transition: "stroke-dasharray 1s cubic-bezier(0.16,1,0.3,1)",
            filter: isFake
              ? "drop-shadow(0 0 6px rgba(220,20,60,0.55))"
              : "drop-shadow(0 0 6px rgba(52,211,153,0.55))",
          }}
        />
      </svg>
      <div className="flex flex-col items-center">
        <span
          className="font-mono text-2xl font-black leading-none"
          style={{ color: textColor }}
        >
          {displayValue}%
        </span>
        <span className="mt-1 text-[10px] uppercase tracking-wider text-zinc-500">
          confidence
        </span>
      </div>
    </div>
  );
}

/* ── Step progress indicator ─────────────────────── */
function StepIndicator({
  hasFile,
  status,
}: {
  hasFile: boolean;
  status: AnalysisStatus;
}) {
  const step1Done = hasFile;
  const step2Done = status === "result" || status === "error";
  const step3Done = status === "result";

  const currentStep = !hasFile
    ? 1
    : status === "idle" || status === "loading"
    ? 2
    : 3;

  const steps = [
    { n: 1, label: "Upload", done: step1Done },
    { n: 2, label: "Analyze", done: step2Done },
    { n: 3, label: "Results", done: step3Done },
  ];

  return (
    <div className="mb-8 flex items-center justify-center">
      {steps.map((step, i) => (
        <div key={step.n} className="flex items-center">
          <div className="flex flex-col items-center gap-1.5">
            <div
              className={[
                "flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold transition-all duration-500",
                step.done
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-400 shadow-[0_0_14px_-2px_rgba(34,211,238,0.5)]"
                  : step.n === currentStep
                  ? "border-violet-400/60 bg-violet-500/15 text-violet-300"
                  : "border-white/10 bg-zinc-900 text-zinc-600",
              ].join(" ")}
            >
              {step.done ? (
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={3}
                  aria-hidden
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              ) : (
                step.n
              )}
            </div>
            <span
              className={[
                "text-[10px] font-medium uppercase tracking-wide transition-colors duration-300",
                step.done
                  ? "text-cyan-500/70"
                  : step.n === currentStep
                  ? "text-zinc-300"
                  : "text-zinc-600",
              ].join(" ")}
            >
              {step.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={[
                "mx-3 mb-4 h-px w-14 transition-all duration-700",
                step.done
                  ? "bg-gradient-to-r from-cyan-400/60 to-violet-400/30"
                  : "bg-white/[0.07]",
              ].join(" ")}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/* ── Main component ──────────────────────────────── */
type FilePreviewItem = { file: File; previewUrl: string };

export function AnalysisWorkspace() {
  const { user } = useAuth();
  const [uploadMode, setUploadMode] = useState<UploadMode>("single");
  const [items, setItems] = useState<FilePreviewItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const [batchResults, setBatchResults] = useState<BatchDetectionItem[] | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Bumped when the user changes the file selection so in-flight API work is ignored. */
  const analysisGenerationRef = useRef(0);
  /** Remount `<input type="file">` so picking the same path again still fires `change`. */
  const [fileInputKey, setFileInputKey] = useState(0);

  const itemsRef = useRef(items);
  itemsRef.current = items;

  const setImageFiles = useCallback((fileList: FileList | File[] | null) => {
    analysisGenerationRef.current += 1;
    setBatchResults(null);
    setErrorMessage(null);
    setStatus("idle");

    const revokePrev = (prev: FilePreviewItem[]) => {
      for (const it of prev) {
        URL.revokeObjectURL(it.previewUrl);
      }
    };

    if (!fileList?.length) {
      setFileInputKey((k) => k + 1);
      setItems((prev) => {
        revokePrev(prev);
        return [];
      });
      return;
    }

    const picked = Array.from(fileList).filter(isImageFile);
    const max = uploadMode === "single" ? 1 : MAX_BATCH;
    const limited = picked.slice(0, max);
    if (!limited.length) {
      setFileInputKey((k) => k + 1);
      setItems((prev) => {
        revokePrev(prev);
        return [];
      });
      return;
    }

    setItems((prev) => {
      revokePrev(prev);
      return limited.map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      }));
    });
  }, [uploadMode]);

  const changeUploadMode = useCallback((next: UploadMode) => {
    if (next === uploadMode) return;
    analysisGenerationRef.current += 1;
    setUploadMode(next);
    setBatchResults(null);
    setErrorMessage(null);
    setStatus("idle");
    setItems((prev) => {
      for (const it of prev) {
        URL.revokeObjectURL(it.previewUrl);
      }
      return [];
    });
  }, [uploadMode]);

  useEffect(() => {
    return () => {
      for (const it of itemsRef.current) {
        URL.revokeObjectURL(it.previewUrl);
      }
    };
  }, []);

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fl = e.target.files;
    if (fl?.length) setImageFiles(fl);
    e.target.value = "";
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const fl = e.dataTransfer.files;
    if (fl?.length) setImageFiles(fl);
  };

  const onAnalyze = async () => {
    if (!items.length || status === "loading" || !user) return;
    const generationAtStart = analysisGenerationRef.current;
    setStatus("loading");
    setBatchResults(null);
    setErrorMessage(null);

    const files = items.map((i) => i.file);

    try {
      const results = await analyzeBatchWithModalApi(files);

      if (generationAtStart !== analysisGenerationRef.current) return;

      setBatchResults(results);
      setStatus("result");
      setFileInputKey((k) => k + 1);

      for (let i = 0; i < results.length; i++) {
        const r = results[i];
        const f = files[i];
        try {
          const placeholderUrl = await uploadDetectionImage(f, user.uid);
          await saveDetectionHistory({
            userId: user.uid,
            imageUrl: placeholderUrl,
            result: r.result,
            confidence: r.confidence,
          });
        } catch (persistErr) {
          console.error("Failed to save detection history:", persistErr);
        }
      }
    } catch (err) {
      if (generationAtStart !== analysisGenerationRef.current) return;
      console.error("Analysis Error:", err);
      setErrorMessage(
        err instanceof Error ? err.message : "Analysis failed. Try again."
      );
      setStatus("error");
      setFileInputKey((k) => k + 1);
    }
  };

  return (
    <div className="flex flex-col">
      <StepIndicator hasFile={items.length > 0} status={status} />

      <div className="grid flex-1 gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">
        {/* ── Upload column ─────────────────────────── */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="h-px flex-1 bg-white/[0.06]" />
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
              Image Source
            </h2>
            <span className="h-px flex-1 bg-white/[0.06]" />
          </div>

          <div
            className="flex rounded-xl border border-white/[0.08] bg-zinc-950/40 p-1"
            role="group"
            aria-label="Upload mode"
          >
            <button
              type="button"
              onClick={() => changeUploadMode("single")}
              className={[
                "flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-200",
                uploadMode === "single"
                  ? "bg-gradient-to-r from-cyan-600/90 to-violet-600/80 text-white shadow-[0_0_20px_-4px_rgba(34,211,238,0.45)]"
                  : "text-zinc-500 hover:text-zinc-300",
              ].join(" ")}
            >
              Single image
            </button>
            <button
              type="button"
              onClick={() => changeUploadMode("batch")}
              className={[
                "flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-200",
                uploadMode === "batch"
                  ? "bg-gradient-to-r from-cyan-600/90 to-violet-600/80 text-white shadow-[0_0_20px_-4px_rgba(34,211,238,0.45)]"
                  : "text-zinc-500 hover:text-zinc-300",
              ].join(" ")}
            >
              Batch (up to {MAX_BATCH})
            </button>
          </div>

          {/* Drop zone */}
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onClick={() => inputRef.current?.click()}
            onDrop={onDrop}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }}
            onDragEnter={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            className={[
              "card-3d relative flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 transition-all duration-300",
              dragActive
                ? "border-cyan-400/70 bg-cyan-500/[0.04] drop-active-glow"
                : "border-white/[0.12] bg-zinc-900/50 hover:border-cyan-500/30 hover:bg-zinc-900/70",
            ].join(" ")}
          >
            <input
              key={`${uploadMode}-${fileInputKey}`}
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple={uploadMode === "batch"}
              className="sr-only"
              onChange={onInputChange}
            />

            {/* Corner targeting brackets */}
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <span
                className={`absolute left-3 top-3 h-5 w-5 rounded-tl-sm border-l-2 border-t-2 transition-colors duration-300 ${
                  dragActive ? "border-cyan-400/80" : "border-cyan-500/25"
                }`}
              />
              <span
                className={`absolute right-3 top-3 h-5 w-5 rounded-tr-sm border-r-2 border-t-2 transition-colors duration-300 ${
                  dragActive ? "border-cyan-400/80" : "border-cyan-500/25"
                }`}
              />
              <span
                className={`absolute bottom-3 left-3 h-5 w-5 rounded-bl-sm border-b-2 border-l-2 transition-colors duration-300 ${
                  dragActive ? "border-cyan-400/80" : "border-cyan-500/25"
                }`}
              />
              <span
                className={`absolute bottom-3 right-3 h-5 w-5 rounded-br-sm border-b-2 border-r-2 transition-colors duration-300 ${
                  dragActive ? "border-cyan-400/80" : "border-cyan-500/25"
                }`}
              />
            </div>

            {!items.length ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="rounded-full border border-white/10 bg-zinc-800/80 p-4 text-cyan-400/80">
                  <svg
                    className="h-10 w-10"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.25}
                    aria-hidden
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-zinc-300">
                    {uploadMode === "single"
                      ? "Drop one image here"
                      : "Drop images here"}
                  </p>
                  <p className="mt-1 text-xs text-zinc-600">
                    or{" "}
                    <span className="text-cyan-500/80">click to browse</span>
                    {" "}
                    · PNG, JPG, WEBP
                    {uploadMode === "batch"
                      ? ` · up to ${MAX_BATCH} images`
                      : " · one file only"}
                  </p>
                </div>
              </div>
            ) : uploadMode === "single" ? (
              <div className="flex w-full flex-col items-center gap-4">
                <div className="scanlines relative h-[220px] w-full max-w-[280px] overflow-hidden rounded-xl border border-white/10 bg-black/40 shadow-[0_0_32px_-8px_rgba(34,211,238,0.15)]">
                  <Image
                    src={items[0].previewUrl}
                    alt="Selected preview"
                    fill
                    unoptimized
                    className="object-contain"
                    sizes="280px"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute left-0 right-0 z-10 h-[2px] bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent"
                    style={{ animation: "scan-sweep 3s ease-in-out infinite" }}
                  />
                </div>
                <div className="text-center">
                  <p className="max-w-[220px] truncate text-xs font-medium text-zinc-300">
                    {items[0].file.name}
                  </p>
                  <p className="text-[10px] text-zinc-600">
                    {(items[0].file.size / 1024).toFixed(0)} KB
                  </p>
                </div>
                <div className="text-center text-[10px] text-zinc-600">
                  1 image selected
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImageFiles(null);
                  }}
                  className="text-xs text-zinc-600 underline-offset-2 transition hover:text-zinc-400 hover:underline"
                >
                  Remove &amp; reset
                </button>
              </div>
            ) : (
              <div className="flex w-full flex-col items-center gap-4">
                <div
                  className={[
                    "grid w-full gap-3",
                    items.length === 1
                      ? "place-items-center"
                      : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3",
                  ].join(" ")}
                >
                  {items.map((it, idx) => (
                    <div
                      key={`${it.previewUrl}-${idx}`}
                      className="relative flex flex-col items-center gap-1.5"
                    >
                      <div className="scanlines relative h-[120px] w-full max-w-[200px] overflow-hidden rounded-xl border border-white/10 bg-black/40 shadow-[0_0_24px_-8px_rgba(34,211,238,0.12)] sm:h-[140px] sm:max-w-none">
                        <Image
                          src={it.previewUrl}
                          alt={`Preview ${idx + 1}`}
                          fill
                          unoptimized
                          className="object-contain"
                          sizes="(max-width:640px) 45vw, 200px"
                        />
                        <div
                          aria-hidden
                          className="pointer-events-none absolute left-0 right-0 z-10 h-[2px] bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent"
                          style={{
                            animation: "scan-sweep 3s ease-in-out infinite",
                          }}
                        />
                        <span
                          className="absolute left-2 top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-cyan-500/40 bg-zinc-950/90 text-xs font-bold text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.35)]"
                          title={`Image ${idx + 1}`}
                        >
                          {idx + 1}
                        </span>
                      </div>
                      <p className="max-w-full truncate px-1 text-center text-[10px] font-medium text-zinc-400">
                        {it.file.name}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="text-center text-[10px] text-zinc-600">
                  {items.length} image{items.length !== 1 ? "s" : ""} selected
                  {items.length >= MAX_BATCH ? ` (max ${MAX_BATCH})` : ""}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImageFiles(null);
                  }}
                  className="text-xs text-zinc-600 underline-offset-2 transition hover:text-zinc-400 hover:underline"
                >
                  Remove &amp; reset
                </button>
              </div>
            )}
          </div>

          {/* Analyze button */}
          <button
            type="button"
            disabled={!items.length || status === "loading"}
            onClick={(e) => {
              e.stopPropagation();
              void onAnalyze();
            }}
            className="group relative w-full overflow-hidden rounded-xl py-3.5 text-sm font-semibold text-white shadow-[0_0_28px_-6px_rgba(34,211,238,0.4)] transition-all duration-300 enabled:hover:shadow-[0_0_40px_-4px_rgba(34,211,238,0.6)] enabled:hover:brightness-110 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-35"
            style={{
              background:
                "linear-gradient(135deg, #0e7490 0%, #5b21b6 100%)",
            }}
          >
            {/* Shimmer sweep */}
            <span
              aria-hidden
              className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-700 group-enabled:group-hover:translate-x-full"
            />
            <span className="relative flex items-center justify-center gap-2">
              {status === "loading" ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden
                  >
                    <circle
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="3"
                      className="opacity-25"
                    />
                    <path
                      d="M4 12a8 8 0 018-8"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      className="opacity-75"
                    />
                  </svg>
                  Analyzing&hellip;
                </>
              ) : (
                <>
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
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
                  {uploadMode === "single"
                    ? "Analyze image"
                    : "Run batch analysis"}
                </>
              )}
            </span>
          </button>
        </section>

        {/* ── Results column ──────────────────────── */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="h-px flex-1 bg-white/[0.06]" />
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
              Analysis Result
            </h2>
            <span className="h-px flex-1 bg-white/[0.06]" />
          </div>

          <div className="card-3d flex min-h-[300px] flex-col rounded-2xl border border-white/[0.08] bg-zinc-900/50 p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] backdrop-blur-sm lg:min-h-[380px]">
            {/* IDLE */}
            {status === "idle" && (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                <div className="rounded-2xl border border-white/[0.07] bg-zinc-800/40 p-5">
                  <svg
                    className="h-10 w-10 text-zinc-700"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1}
                    aria-hidden
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                    />
                  </svg>
                </div>
                <p className="max-w-[240px] text-sm leading-relaxed text-zinc-600">
                  {uploadMode === "single"
                    ? "Use Single image, upload one picture, then analyze."
                    : `Use Batch to compare up to ${MAX_BATCH} images with numbered results.`}
                </p>
              </div>
            )}

            {/* LOADING */}
            {status === "loading" && (
              <div className="flex flex-1 flex-col items-center justify-center gap-6">
                {/* Orbital rings spinner */}
                <div className="relative h-20 w-20">
                  <div className="animate-spin-slow absolute inset-0 rounded-full border-2 border-dashed border-cyan-500/20" />
                  <div className="animate-spin-rev absolute inset-2 rounded-full border-2 border-transparent border-t-violet-400 border-r-cyan-400/60" />
                  <div
                    className="absolute inset-4 rounded-full border-2 border-transparent border-b-cyan-300 border-l-violet-400/50"
                    style={{ animation: "spin-slow 6s linear infinite" }}
                  />
                  <div className="absolute inset-[30%] rounded-full bg-gradient-to-br from-cyan-500/40 to-violet-500/40 blur-sm" />
                </div>
                <div className="flex flex-col items-center gap-1">
                  <p className="text-gradient-animate text-sm font-semibold">
                    Analyzing neural patterns
                  </p>
                  <p className="text-xs text-zinc-600">Running AI inference&hellip;</p>
                </div>
              </div>
            )}

            {/* ERROR */}
            {status === "error" && (
              <div className="animate-slide-up flex flex-1 flex-col items-center justify-center gap-4 px-2 text-center">
                <div className="rounded-2xl border border-red-500/25 bg-red-950/30 p-4 text-red-400">
                  <svg
                    className="h-9 w-9"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.25}
                    aria-hidden
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="font-medium text-red-300">Analysis failed</p>
                  {errorMessage && (
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-500">
                      {errorMessage}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setStatus("idle");
                  }}
                  className="rounded-lg border border-white/10 px-4 py-2 text-xs text-zinc-300 transition hover:border-cyan-500/40 hover:text-white"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* RESULT */}
            {status === "result" && batchResults?.length ? (
              uploadMode === "single" ? (
                <div className="animate-slide-up flex flex-1 flex-col items-center justify-center gap-6 py-4">
                  <div
                    className={[
                      "animate-flip-badge flex min-w-[160px] flex-col items-center rounded-2xl border-2 px-8 py-5",
                      batchResults[0].result === "FAKE"
                        ? "border-[crimson]/60 bg-red-950/40 shadow-[0_0_60px_-15px_rgba(220,20,60,0.5)]"
                        : "border-emerald-400/60 bg-emerald-950/35 shadow-[0_0_60px_-15px_rgba(52,211,153,0.4)]",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "text-5xl font-black tracking-tighter sm:text-6xl",
                        batchResults[0].result === "FAKE"
                          ? "text-[crimson]"
                          : "text-emerald-400",
                      ].join(" ")}
                      style={{
                        textShadow:
                          batchResults[0].result === "FAKE"
                            ? "0 0 20px rgba(220,20,60,0.5), 0 0 40px rgba(220,20,60,0.25)"
                            : "0 0 20px rgba(52,211,153,0.5), 0 0 40px rgba(52,211,153,0.25)",
                      }}
                    >
                      {batchResults[0].result}
                    </span>
                    <span
                      className={`mt-1.5 text-[10px] uppercase tracking-widest ${
                        batchResults[0].result === "FAKE"
                          ? "text-red-400/60"
                          : "text-emerald-500/60"
                      }`}
                    >
                      {batchResults[0].result === "FAKE"
                        ? "AI-generated detected"
                        : "Authentic image"}
                    </span>
                  </div>

                  <ConfidenceGauge
                    confidence={batchResults[0].confidence}
                    label={batchResults[0].result}
                  />

                  <button
                    type="button"
                    onClick={() => setImageFiles(null)}
                    className="text-xs text-zinc-600 underline-offset-2 transition hover:text-zinc-400 hover:underline"
                  >
                    Analyze another image →
                  </button>
                </div>
              ) : (
                <div className="animate-slide-up flex max-h-[min(420px,60vh)] flex-1 flex-col gap-3 overflow-y-auto py-2 pr-1">
                  <p className="text-center text-[10px] font-medium uppercase tracking-widest text-zinc-500">
                    Batch results ({batchResults.length} images)
                  </p>
                  <ul className="flex flex-col gap-2">
                    {batchResults.map((row) => (
                      <li
                        key={row.index}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-zinc-950/40 px-3 py-2.5 text-sm"
                      >
                        <span className="flex items-center gap-2 font-mono text-zinc-400">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-cyan-500/30 bg-cyan-500/10 text-xs font-bold text-cyan-300">
                            {row.index}
                          </span>
                          <span
                            className={[
                              "font-bold tracking-tight",
                              row.result === "FAKE"
                                ? "text-[crimson]"
                                : "text-emerald-400",
                            ].join(" ")}
                          >
                            {row.result}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs text-zinc-400">
                          {row.confidence}%{" "}
                          <span className="text-zinc-600">confidence</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => setImageFiles(null)}
                    className="mt-1 text-center text-xs text-zinc-600 underline-offset-2 transition hover:text-zinc-400 hover:underline"
                  >
                    Analyze another batch →
                  </button>
                </div>
              )
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}