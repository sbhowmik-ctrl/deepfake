import type { Timestamp } from "firebase/firestore";

export type HistoryDoc = {
  userId: string;
  imageUrl: string;
  result: "FAKE" | "REAL";
  confidence: number;
  createdAt: Timestamp | null;
};
