import { initializeApp } from "firebase/app";

/**
 * BPIM2 と同じ Firebase プロジェクト（Web API キーは公開情報）。authDomain はこのアプリ自身のホストにし、`/__/auth/*` を bpimv2.firebaseapp.com へ中継する（vite.config.ts / README 参照）。
 * 別ドメインの iframe ではリダイレクトの結果を受け取れない、ブラウザの保存領域の分離を避けるため。
 */
export const firebaseApp = initializeApp({
  apiKey: "AIzaSyAIlzzxI0kZtIe4vvjSIiRwfqSQVZtbluM",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? location.host,
  projectId: "bpimv2",
  storageBucket: "bpimv2.appspot.com",
  messagingSenderId: "199747072203",
  appId: "1:199747072203:web:79b7545a4e426763b5ab4e",
});
