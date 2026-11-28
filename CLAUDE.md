# BPIM2-Camera

beatmania IIDX のリザルト画面を撮影/取り込みして OCR し、BPI を算出する PWA。要件は [docs/requirements.md](docs/requirements.md)。

## 構成

- Vite + React + TypeScript + Tailwind CSS v4 + shadcn/ui（デザインは Hallmark 準拠で、AI 臭い装飾を避ける）
- 推論は端末内（Worker + OffscreenCanvas）。通信は BPI 計算 API と曲マスタ更新のみ
- パスエイリアス: `@/` → `src/`
- 曲マスタは BPIM2 の `allSongs` 相当（☆1〜12 全難易度）。BPI は ☆11/12 のみ算出し、それ以外は「BPI算出対象外」としつつ読み取り・X シェアは行える

## ルール（`.claude/rules/`）

bpim2 から継承（`coding-conventions.md`・`components.md`・`design-guidelines.md` など）。`git-workflow.md` のみ本リポジトリ向けに master 運用へ調整済み。`db-layer.md` は DB 層がないため持たない。

## ディレクトリ構成（bpim2 準拠）

- `src/components/ui/`: shadcn/ui。`src/components/partials/{features,common,modal,shell}/<名前>/`: 画面の部品（`index.tsx` にロジック、`ui.tsx` に副作用のない表示。詳細は `components.md`）
- `src/hooks/<ドメイン>/`: ドメインごとのフック（横断的なものは `common/`）。ドメインは `src/lib/` と同じ分け方
- `src/lib/<ドメイン>/`: ロジック。UI（React）に依存しない
- `src/types/<ドメイン>.ts`: 型定義（`@/types/...` から import する）。ロジック側のファイルに、共有する型を置かない
