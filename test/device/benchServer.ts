import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Plugin, PreviewServer, ViteDevServer } from "vite";

/**
 * 実機試験のスイート（test/device）に、正解つきのデータを配り、結果を受け取る（開発サーバーと pnpm bench:device のプレビューだけ）。
 * データ（internal/captures・internal/r2samples・internal/lab/truth.json・internal/master.local.json）は git 管理外。
 *
 * - GET  /__bench/samples?set=all|cap|r2  → [{ id, truth }]
 * - GET  /__bench/img?id=..&part=score|title|judge → JPEG
 * - GET  /__bench/master → 評価用の曲データ（アーティスト名つき。test/eval の loadLabMaster と同じ）
 * - POST /__bench/result?label=.. → internal/device-bench/<label>.json に保存し、要約を summary.tsv に足す
 * - POST /__bench/log → ターミナルに出す
 */
const ROOT = path.resolve(import.meta.dirname, "../..");
const at = (...p: string[]) => path.join(ROOT, ...p);

interface Sample {
  id: string;
  files: Record<"score" | "title" | "judge", string>;
}

function samples(set: string): Sample[] {
  const out: Sample[] = [];
  const r2 = at("internal/r2samples");
  if ((set === "all" || set === "r2") && existsSync(r2))
    for (const u of readdirSync(r2))
      for (const id of readdirSync(path.join(r2, u))) {
        const dir = path.join(r2, u, id);
        if (existsSync(path.join(dir, "score.jpg"))) out.push({ id: `r2/${id.slice(0, 8)}`, files: { score: path.join(dir, "score.jpg"), title: path.join(dir, "title.jpg"), judge: path.join(dir, "judge.jpg") } });
      }
  const cap = at("internal/captures");
  if ((set === "all" || set === "cap") && existsSync(cap))
    for (const f of readdirSync(cap).filter((f) => f.endsWith("_score.jpg")).sort()) {
      const id = f.slice(0, -"_score.jpg".length);
      out.push({ id: `cap/${id}`, files: { score: path.join(cap, `${id}_score.jpg`), title: path.join(cap, `${id}_title.jpg`), judge: path.join(cap, `${id}_judge.jpg`) } });
    }
  return out;
}

const readJson = <T>(file: string, fallback: T): T => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : fallback);

function master() {
  const songs = readJson<{ songs: { title: string }[] }>(at("internal/master.local.json"), { songs: [] }).songs;
  const artists = readJson<Record<string, string>>(at("internal/artists.local.json"), {});
  return { songs: songs.map((s) => (artists[s.title] ? { ...s, artist: artists[s.title] } : s)) };
}

/** 要約の 1 行（列は summary.tsv の見出し） */
const SUMMARY_HEADER = "at\tlabel\tdevice\tbackend\tn\tmsAvg\tmsP50\tmsP90\tcalls\texOk\texBad\texNone\tsongOk\tsongBad\tsongNone\n";

type Middlewares = ViteDevServer["middlewares"] | PreviewServer["middlewares"];

function install(middlewares: Middlewares) {
  const byId = new Map<string, Sample>();
  middlewares.use("/__bench/", (req, res) => {
    const url = new URL(req.url ?? "", "http://x");
    const send = (status: number, body: string | Buffer, type = "application/json") => {
      res.statusCode = status;
      res.setHeader("content-type", type);
      // 隔離したページ（COEP: require-corp）から読めるように
      res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      res.end(body);
    };
    const route = url.pathname.replace(/^\/+/, "");
    if (req.method === "GET" && route === "samples") {
      const truth = readJson<Record<string, unknown>>(at("internal/lab/truth.json"), {});
      const list = samples(url.searchParams.get("set") ?? "all");
      for (const s of list) byId.set(s.id, s);
      return send(200, JSON.stringify(list.map((s) => ({ id: s.id, truth: truth[s.id] ?? null }))));
    }
    if (req.method === "GET" && route === "img") {
      const s = byId.get(url.searchParams.get("id") ?? "");
      const part = url.searchParams.get("part") as keyof Sample["files"] | null;
      if (!s || !part || !(part in s.files) || !existsSync(s.files[part])) return send(404, "");
      return send(200, readFileSync(s.files[part]), "image/jpeg");
    }
    if (req.method === "GET" && route === "master") return send(200, JSON.stringify(master()));
    if (req.method === "POST" && (route === "result" || route === "log")) {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        const body = Buffer.concat(chunks).toString("utf8");
        if (route === "log") {
          console.log(`[bench] ${body}`);
          return send(204, "");
        }
        const label = (url.searchParams.get("label") ?? "run").replace(/[^A-Za-z0-9_.-]/g, "_");
        const dir = at("internal/device-bench");
        mkdirSync(dir, { recursive: true });
        const data = JSON.parse(body) as { summary: Record<string, string | number> };
        writeFileSync(path.join(dir, `${label}.json`), JSON.stringify(data, null, 1));
        const file = path.join(dir, "summary.tsv");
        if (!existsSync(file)) writeFileSync(file, SUMMARY_HEADER);
        appendFileSync(file, SUMMARY_HEADER.trim().split("\t").map((k) => String(data.summary[k] ?? "")).join("\t") + "\n");
        console.log(`[bench] 保存しました: internal/device-bench/${label}.json`);
        send(204, "");
      });
      return;
    }
    send(404, "");
  });
}

export function deviceBench(): Plugin {
  return {
    name: "device-bench",
    configureServer: (server) => install(server.middlewares),
    configurePreviewServer: (server) => install(server.middlewares),
  };
}
