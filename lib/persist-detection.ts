import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { deleteObject, listAll, ref } from "firebase/storage";
import type { DetectionLabel } from "@/lib/modal-api";
import { db, storage } from "@/lib/firebase";

function safeFileName(name: string) {
  const base = name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return base || "image";
}

export async function uploadDetectionImage(
  file: File,
  userId: string
): Promise<string> {
  // BYPASS FIREBASE STORAGE:
  // Instead of uploading the file to a paid storage bucket, 
  // we return a simple local placeholder identifier to use in our text history.
  return `direct_upload:${safeFileName(file.name)}`;
}

export async function saveDetectionHistory(params: {
  userId: string;
  imageUrl: string;
  result: DetectionLabel;
  confidence: number;
}) {
  const { userId, imageUrl, result, confidence } = params;
  
  // Saves the text data (including our placeholder imageUrl) to the free Firestore database.
  await addDoc(collection(db, "history"), {
    userId,
    imageUrl,
    result,
    confidence,
    createdAt: serverTimestamp(),
  });
}

export async function clearDetectionHistory(userId: string): Promise<void> {
  // Delete all Firestore history documents for this user
  const q = query(collection(db, "history"), where("userId", "==", userId));
  const snap = await getDocs(q);
  await Promise.all(
    snap.docs.map((d) => deleteDoc(doc(db, "history", d.id)))
  );

  // Delete all stored image files under detections/{userId}/ 
  // (We keep this here just in case you have old images in the bucket from previous testing)
  try {
    const folderRef = ref(storage, `detections/${userId}`);
    const listed = await listAll(folderRef);
    await Promise.all(listed.items.map((item) => deleteObject(item)));
  } catch {
    // Folder may not exist yet — not an error
  }
}