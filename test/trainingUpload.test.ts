import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { resetDbForTest } from "@/lib/storage/db";
import type { TrainingSample } from "@/types/storage";
import { confirmSample, countPendingSamples, listSamples, saveSample } from "@/lib/storage/samples";
import { canUpload, flushSamples } from "@/lib/training/upload";
import { handle, type Env } from "../worker/src/index";
import { presignUrl } from "../worker/src/presign";
import { record } from "./fixtures";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetDbForTest();
});

const sample = (id: string): TrainingSample => ({
  id,
  createdAt: 1,
  playSide: "1P",
  chart: record().chart,
  exScore: 1796,
  autoConfirmed: true,
  correctedFields: [],
  scoreCrop: new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }),
  titleCrop: new Blob([new Uint8Array([4, 5])], { type: "image/jpeg" }),
});

const env: Env = { R2_ACCOUNT_ID: "acct", R2_BUCKET: "bkt", R2_ACCESS_KEY_ID: "AK", R2_SECRET_ACCESS_KEY: "SK", ALLOWED_ORIGINS: "https://app.example" };
const req = (body: unknown, init: RequestInit = {}) =>
  new Request("https://w.example/v1/upload-urls", { method: "POST", body: JSON.stringify(body), headers: { Origin: "https://app.example" }, ...init });
const good = { deviceId: "11111111-2222-3333-4444-555555555555", id: "sample-0001", files: [{ name: "score", size: 3 }, { name: "title", size: 2 }, { name: "labels", size: 100 }] };

describe("presignUrl", () => {
  it("AWS 公式ドキュメントの署名例と一致する", async () => {
    const url = await presignUrl({
      method: "GET",
      host: "examplebucket.s3.amazonaws.com",
      path: "/test.txt",
      accessKeyId: "AKIAIOSFODNN7EXAMPLE",
      secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
      region: "us-east-1",
      expiresIn: 86400,
      now: new Date("2013-05-24T00:00:00Z"),
    });
    expect(url).toContain("X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404");
  });
});

describe("署名付き URL を発行する Worker", () => {
  it("正しい要求には、ファイルごとの PUT URL を返す（キーはサンプル単位）", async () => {
    const res = await handle(req(good), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://app.example");
    const { uploads } = (await res.json()) as { uploads: { name: string; url: string }[] };
    expect(uploads.map((u) => u.name)).toEqual(["score", "title", "labels"]);
    expect(uploads[0].url).toContain(`https://acct.r2.cloudflarestorage.com/bkt/samples/${good.deviceId}/sample-0001/score.jpg?`);
    expect(uploads[0].url).toContain("X-Amz-SignedHeaders=content-length%3Bcontent-type%3Bhost");
  });

  it("申告したサイズを署名に入れる（違うサイズの本文では署名が合わない）", async () => {
    const sign = async (size: number) => {
      const res = await handle(req({ ...good, files: [{ name: "score", size }, good.files[1], good.files[2]] }), env, new Date("2026-01-01T00:00:00Z"));
      const { uploads } = (await res.json()) as { uploads: { url: string }[] };
      return new URL(uploads[0].url).searchParams.get("X-Amz-Signature");
    };
    expect(await sign(3)).toBe(await sign(3));
    expect(await sign(3)).not.toBe(await sign(4));
  });

  it("パネルの中のほかの欄（使用オプション・FAST/SLOW・ミスカウント）の画像も受け付ける", async () => {
    const res = await handle(req({ ...good, files: [...good.files, { name: "useOption", size: 3 }, { name: "fastSlow", size: 3 }, { name: "missCount", size: 3 }] }), env);
    expect(res.status).toBe(200);
    const { uploads } = (await res.json()) as { uploads: { name: string; url: string }[] };
    expect(uploads.find((u) => u.name === "missCount")?.url).toContain(`/sample-0001/missCount.jpg?`);
  });

  it("撮影した写真の全体も受け付ける（切り出しより大きい上限）", async () => {
    const res = await handle(req({ ...good, files: [...good.files, { name: "full", size: 1_500_000 }] }), env);
    expect(res.status).toBe(200);
    const { uploads } = (await res.json()) as { uploads: { name: string; url: string }[] };
    expect(uploads.find((u) => u.name === "full")?.url).toContain(`/sample-0001/full.jpg?`);
    expect((await handle(req({ ...good, files: [...good.files, { name: "full", size: 3_000_000 }] }), env)).status).toBe(400);
  });

  it.each([
    ["パスを抜ける id", { ...good, id: "../../etc" }],
    ["未知のファイル名", { ...good, files: [...good.files, { name: "evil", size: 1 }] }],
    ["大きすぎる画像", { ...good, files: [{ name: "score", size: 10_000_000 }, good.files[1], good.files[2]] }],
    ["labels がない", { ...good, files: good.files.slice(0, 2) }],
    ["重複したファイル", { ...good, files: [...good.files, good.files[0]] }],
  ])("%s は 400 で断る", async (_n, body) => {
    expect((await handle(req(body), env)).status).toBe(400);
  });

  it("許可していないオリジンには CORS ヘッダーを付けない / POST 以外と別パスは断る", async () => {
    const res = await handle(req(good, { headers: { Origin: "https://evil.example" } }), env);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect((await handle(new Request("https://w.example/v1/upload-urls"), env)).status).toBe(405);
    expect((await handle(new Request("https://w.example/x", { method: "POST" }), env)).status).toBe(404);
  });
});

describe("動画分析の送信（元の動画と解析結果）", () => {
  const vreq = (body: unknown) =>
    new Request("https://w.example/v1/video-upload-urls", { method: "POST", body: JSON.stringify(body), headers: { Origin: "https://app.example" } });
  const video = { deviceId: good.deviceId, id: "video-0001", video: { size: 80_000_000, type: "video/mp4" }, result: { size: 50_000 } };

  it("動画と解析結果の PUT URL を、videos/ の下に返す（サイズと種類を署名に入れる）", async () => {
    const res = await handle(vreq(video), env);
    expect(res.status).toBe(200);
    const { uploads } = (await res.json()) as { uploads: { name: string; url: string; contentType: string }[] };
    expect(uploads.map((u) => [u.name, u.contentType])).toEqual([
      ["video", "video/mp4"],
      ["result", "application/json"],
    ]);
    expect(uploads[0]!.url).toContain(`/bkt/videos/${good.deviceId}/video-0001/video.mp4?`);
    expect(uploads[1]!.url).toContain(`/bkt/videos/${good.deviceId}/video-0001/result.json?`);
    expect(uploads[0]!.url).toContain("X-Amz-SignedHeaders=content-length%3Bcontent-type%3Bhost");
  });

  it.each([
    ["動画でない種類", { ...video, video: { size: 10, type: "text/html" } }],
    ["大きすぎる動画（1GiB 超）", { ...video, video: { size: 2 * 1024 ** 3, type: "video/mp4" } }],
    ["大きすぎる解析結果", { ...video, result: { size: 10_000_000 } }],
    ["パスを抜ける id", { ...video, id: "../../x" }],
  ])("%s は 400 で断る", async (_n, body) => {
    expect((await handle(vreq(body), env)).status).toBe(400);
  });
});

describe("flushSamples", () => {
  const fakeFetch = (failPut = false) =>
    vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url) === "https://w.example/v1/upload-urls") {
        const { files } = JSON.parse(String(init?.body)) as { files: { name: string }[] };
        return Response.json({ uploads: files.map((f) => ({ name: f.name, url: `https://r2.example/${f.name}`, contentType: f.name === "labels" ? "application/json" : "image/jpeg" })) });
      }
      return new Response(null, { status: failPut ? 500 : 200 });
    });
  const opts = (f: typeof fetch) => ({ endpoint: "https://w.example/v1/upload-urls", deviceId: "11111111-2222-3333-4444-555555555555", fetchImpl: f });

  it("未送信のサンプルを送り、送れたものに送信済みの印を付ける（2 回目は送らない）", async () => {
    await saveSample(sample("sample-0001"));
    await saveSample(sample("sample-0002"));
    const f = fakeFetch();
    expect(await flushSamples(opts(f as unknown as typeof fetch))).toEqual({ uploaded: 2, failed: 0 });
    // 1 サンプルあたり、URL 発行 1 回 + PUT 3 回（score・title・labels。judge はない）
    expect(f).toHaveBeenCalledTimes(8);
    expect(await countPendingSamples()).toBe(0);
    expect((await listSamples()).every((s) => s.uploadedAt !== undefined)).toBe(true);
    expect(await flushSamples(opts(f as unknown as typeof fetch))).toEqual({ uploaded: 0, failed: 0 });
  });

  it("確定前に送ったサンプルは、確定で正解ラベルが入り、未送信に戻って送り直される", async () => {
    await saveSample({ ...sample("sample-0001"), chart: null, exScore: null, confirmed: false, rev: 0 });
    const f = fakeFetch();
    await flushSamples(opts(f as unknown as typeof fetch));
    expect((await listSamples())[0]?.uploadedAt).toBeDefined();
    await confirmSample("sample-0001", { chart: record().chart, exScore: 1796, autoConfirmed: true, correctedFields: [] });
    const [s] = await listSamples();
    expect(s).toMatchObject({ confirmed: true, exScore: 1796, rev: 1 });
    expect(s?.uploadedAt).toBeUndefined();
    expect(await flushSamples(opts(f as unknown as typeof fetch))).toEqual({ uploaded: 1, failed: 0 });
  });

  it("画像を含めない設定なら labels だけ送り、あとで画像を含めると画像つきで送り直す", async () => {
    await saveSample(sample("sample-0001"));
    const f = fakeFetch();
    expect(await flushSamples({ ...opts(f as unknown as typeof fetch), includeImage: false })).toEqual({ uploaded: 1, failed: 0 });
    // URL 発行 1 回 + PUT 1 回（labels のみ）
    expect(f).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(f.mock.calls[0]?.[1]?.body)).files).toEqual([{ name: "labels", size: expect.any(Number) }]);
    expect(await countPendingSamples(false)).toBe(0);
    expect(await countPendingSamples(true)).toBe(1);
    expect(await flushSamples({ ...opts(f as unknown as typeof fetch), includeImage: true })).toEqual({ uploaded: 1, failed: 0 });
    expect(await countPendingSamples(true)).toBe(0);
  });

  it("パネルの中のほかの欄の切り出しと、確定した値も送る（labels に R2 でのファイル名を書く）", async () => {
    const jpg = () => new Blob([new Uint8Array([9])], { type: "image/jpeg" });
    await saveSample({ ...sample("sample-0001"), extraCrops: { useOption: jpg(), missCount: jpg() }, useOption: "RANDOM", missCount: 4, fast: 65, slow: 119 });
    const f = fakeFetch();
    expect(await flushSamples(opts(f as unknown as typeof fetch))).toEqual({ uploaded: 1, failed: 0 });
    expect(JSON.parse(String(f.mock.calls[0]?.[1]?.body)).files.map((x: { name: string }) => x.name)).toEqual(["score", "title", "useOption", "missCount", "labels"]);
    const labelsPut = f.mock.calls.find((c) => String(c[0]).endsWith("/labels"));
    const labels = JSON.parse(await (labelsPut?.[1]?.body as Blob).text());
    expect(labels).toMatchObject({ useOption: "RANDOM", missCount: 4, fast: 65, slow: 119, useOptionImage: "useOption.jpg", missCountImage: "missCount.jpg" });
  });

  it("撮影した写真の全体も送る（labels に full.jpg と書く）", async () => {
    await saveSample({ ...sample("sample-0001"), fullImage: new Blob([new Uint8Array([7, 7])], { type: "image/jpeg" }) });
    const f = fakeFetch();
    expect(await flushSamples(opts(f as unknown as typeof fetch))).toEqual({ uploaded: 1, failed: 0 });
    expect(JSON.parse(String(f.mock.calls[0]?.[1]?.body)).files.map((x: { name: string }) => x.name)).toEqual(["score", "title", "full", "labels"]);
    const labelsPut = f.mock.calls.find((c) => String(c[0]).endsWith("/labels"));
    expect(JSON.parse(await (labelsPut?.[1]?.body as Blob).text())).toMatchObject({ fullImage: "full.jpg" });
    // 送れたら端末からは消し、送った印だけ残す
    const [s] = await listSamples();
    expect(s?.fullImage).toBeUndefined();
    expect(s?.fullImageUploaded).toBe(true);
    // 確定して送り直すときは、写真は送らず、labels には名前を書く
    await confirmSample("sample-0001", { chart: record().chart, exScore: 1796, autoConfirmed: false, correctedFields: [] });
    f.mockClear();
    expect(await flushSamples(opts(f as unknown as typeof fetch))).toEqual({ uploaded: 1, failed: 0 });
    expect(JSON.parse(String(f.mock.calls[0]?.[1]?.body)).files.map((x: { name: string }) => x.name)).toEqual(["score", "title", "labels"]);
    const again = f.mock.calls.find((c) => String(c[0]).endsWith("/labels"));
    expect(JSON.parse(await (again?.[1]?.body as Blob).text())).toMatchObject({ fullImage: "full.jpg", confirmed: true });
  });

  it("画像を含めない設定なら、写真の全体も送らない", async () => {
    await saveSample({ ...sample("sample-0001"), fullImage: new Blob([new Uint8Array([7])], { type: "image/jpeg" }) });
    const f = fakeFetch();
    await flushSamples({ ...opts(f as unknown as typeof fetch), includeImage: false });
    expect(JSON.parse(String(f.mock.calls[0]?.[1]?.body)).files.map((x: { name: string }) => x.name)).toEqual(["labels"]);
  });

  it("送信先の Worker が古く、ほかの欄の画像を断られたら、それを除いて送り直す", async () => {
    await saveSample({ ...sample("sample-0001"), extraCrops: { useOption: new Blob([new Uint8Array([9])], { type: "image/jpeg" }) } });
    const ok = fakeFetch();
    const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url) === "https://w.example/v1/upload-urls" && String(init?.body).includes("useOption")) return new Response(JSON.stringify({ error: "ファイル名が不正です" }), { status: 400 });
      return ok(url, init);
    });
    expect(await flushSamples(opts(f as unknown as typeof fetch))).toEqual({ uploaded: 1, failed: 0 });
    expect(await countPendingSamples()).toBe(0);
  });

  it("PUT に失敗したサンプルは未送信のまま残す", async () => {
    await saveSample(sample("sample-0001"));
    expect(await flushSamples(opts(fakeFetch(true) as unknown as typeof fetch))).toEqual({ uploaded: 0, failed: 1 });
    expect(await countPendingSamples()).toBe(1);
  });
});

describe("canUpload", () => {
  it("同意があるときだけ送る", () => {
    expect(canUpload({ statsConsent: true })).toBe(true);
    expect(canUpload({ statsConsent: null })).toBe(false);
    expect(canUpload({ statsConsent: false })).toBe(false);
  });
});
