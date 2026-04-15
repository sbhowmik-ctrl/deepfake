export type DetectionLabel = "FAKE" | "REAL";

function getModalApiUrl(): string {
  const base = process.env.NEXT_PUBLIC_MODAL_API_URL;
  if (!base?.trim()) {
    throw new Error("NEXT_PUBLIC_MODAL_API_URL is not set.");
  }
  return base.replace(/\/$/, "");
}

/** Same env as single /predict; maps to /predict/batch for batch requests. */
function getModalBatchApiUrl(): string {
  const u = getModalApiUrl();
  if (u.endsWith("/predict")) {
    return `${u}/batch`;
  }
  return `${u}/predict/batch`;
}

function normalizeLabel(raw: unknown): DetectionLabel {
  if (typeof raw === "boolean") {
    return raw ? "FAKE" : "REAL";
  }
  if (typeof raw === "number") {
    if (raw === 1) return "FAKE";
    if (raw === 0) return "REAL";
  }
  const s = String(raw ?? "").trim().toUpperCase();
  if (s === "FAKE" || s === "REAL") return s;
  if (s.includes("FAKE") || s === "0" || s === "FALSE") return "FAKE";
  if (s.includes("REAL") || s === "1" || s === "TRUE") return "REAL";
  throw new Error(`Unexpected result value: ${String(raw)}`);
}

function normalizeConfidence(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return 0;
  }
  if (raw >= 0 && raw <= 1) {
    return Math.round(raw * 100);
  }
  return Math.round(Math.min(100, Math.max(0, raw)));
}

type ModalJsonBody = {
  result?: unknown;
  confidence?: unknown;
};

/**
 * POSTs the image as multipart/form-data to the Modal API base URL.
 * Expects JSON: { result, confidence }
 */
export async function analyzeWithModalApi(
  file: File
): Promise<{ result: DetectionLabel; confidence: number }> {
  const url = getModalApiUrl();
  const body = new FormData();
  body.append("file", file, file.name);

  const res = await fetch(url, {
    method: "POST",
    body,
  });

  const text = await res.text();
  let data: ModalJsonBody = {};
  try {
    data = text ? (JSON.parse(text) as ModalJsonBody) : {};
  } catch {
    throw new Error("Modal API returned non-JSON response.");
  }

  if (!res.ok) {
    const msg =
      typeof (data as { error?: string }).error === "string"
        ? (data as { error: string }).error
        : text || res.statusText;
    throw new Error(msg || `Request failed (${res.status})`);
  }

  return {
    result: normalizeLabel(data.result),
    confidence: normalizeConfidence(data.confidence),
  };
}

export type BatchDetectionItem = {
  index: number;
  result: DetectionLabel;
  confidence: number;
};

type BatchModalJsonBody = {
  results?: Array<{
    index?: unknown;
    result?: unknown;
    confidence?: unknown;
  }>;
  error?: string;
};

/**
 * POST multiple images (max 10) as multipart field "files".
 * Expects JSON: { results: [{ index, result, confidence }, ...] }
 */
export async function analyzeBatchWithModalApi(
  files: File[]
): Promise<BatchDetectionItem[]> {
  if (files.length === 0) {
    throw new Error("No files to analyze.");
  }
  if (files.length > 10) {
    throw new Error("Maximum 10 images per batch.");
  }

  const url = getModalBatchApiUrl();
  const body = new FormData();
  for (const f of files) {
    body.append("files", f, f.name);
  }

  const res = await fetch(url, {
    method: "POST",
    body,
  });

  const text = await res.text();
  let data: BatchModalJsonBody = {};
  try {
    data = text ? (JSON.parse(text) as BatchModalJsonBody) : {};
  } catch {
    data = {};
  }

  if (res.ok) {
    const raw = data.results;
    if (!Array.isArray(raw) || raw.length !== files.length) {
      throw new Error("Batch API returned an unexpected payload.");
    }
    return raw.map((row, i) => ({
      index:
        typeof row.index === "number" && Number.isFinite(row.index)
          ? row.index
          : i + 1,
      result: normalizeLabel(row.result),
      confidence: normalizeConfidence(row.confidence),
    }));
  }

  // Deployments that only expose POST /predict (no /predict/batch yet) return 404.
  if (res.status === 404 || res.status === 405) {
    const singles = await Promise.all(
      files.map((file) => analyzeWithModalApi(file))
    );
    return singles.map((row, i) => ({
      index: i + 1,
      result: row.result,
      confidence: row.confidence,
    }));
  }

  const msg =
    typeof data.error === "string"
      ? data.error
      : text || res.statusText;
  throw new Error(msg || `Request failed (${res.status})`);
}
