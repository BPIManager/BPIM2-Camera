import { openDB } from "idb";
import type { CameraDB, CameraDb } from "@/types/storage";


let dbPromise: Promise<CameraDb> | null = null;

export function getDb(name = "bpim2-camera"): Promise<CameraDb> {
  dbPromise ??= openDB<CameraDB>(name, 2, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore("history", { keyPath: "id" }).createIndex("by-date", "createdAt");
        db.createObjectStore("images");
        db.createObjectStore("aliases", { keyPath: "text" });
        db.createObjectStore("meta");
        db.createObjectStore("master");
      }
      if (oldVersion < 2) {
        db.createObjectStore("samples", { keyPath: "id" }).createIndex("by-date", "createdAt");
      }
    },
  });
  return dbPromise;
}

/** テスト用。接続を捨てて別 DB を開き直せるようにする */
export function resetDbForTest() {
  dbPromise = null;
}
