# BPIM2 Camera

A PWA that reads the result screen of beatmania IIDX from a phone camera (or an imported image), identifies the song and chart, reads the EX score, and shows the BPI. Scores can be registered to [BPIM2](https://bpi2.poyashi.me), and the result can be shared to X as an image.

- App: https://bpi-cam.poyashi.me
- Requirements: [docs/requirements.md](docs/requirements.md) (Japanese)
- License: [AGPL-3.0](LICENSE)

All recognition runs on the device (WebAssembly in Web Workers). The network is used only for the song master, the BPI calculation / ranking API, sign-in, BPIM2 sync, and the optional training-data upload.

## Features

- **Camera capture** with white guide frames (score, song-title band, judge table). Frames can be adjusted in setup, in Settings, or directly on the camera view (drag to move, drag a corner to resize).
- **Auto capture** (experimental): shoots when the screen is steady. Uses the tiny OCR model for a quick preview; the shutter button always uses the small model.
- **Camera selection** with a live preview in setup and Settings.
- **Result drawer**: song / chart, EX score, BPI, estimated rank, BPI chart, history for the chart. Every value can be corrected by hand.
- **History** stored on the device (image and result).
- **BPIM2 sync** (sign-in required: Google / X / LINE / email) to the latest version or INFINITAS.
- **Share to X** as the photo or a card, with a customizable text template. Optional save to the camera roll.
- **Cancel handling**: if OCR is cancelled while auto-save is on, a dialog asks whether to save only the image.
- **Debug mode** (Settings): shows the OCR result JSON at the bottom of Settings.
- **Open-source licenses** are listed (collapsed) in Settings.

BPI is calculated only for ☆11 and ☆12. Lower levels are still read, stored, and shared; the BPI is shown as "not applicable".

## Commands

```
pnpm install
pnpm models:fetch   # download the PaddleOCR models into public/models/paddle (not in git)
pnpm dev            # dev server
pnpm build          # type-check and build
pnpm preview        # serve the build
pnpm test           # unit tests (vitest)
pnpm typecheck
pnpm eval           # evaluation on real images (separate vitest config; see below)
pnpm train:digits   # rebuild public/models/digits.json from training/manifest.json
pnpm licenses:gen   # regenerate src/generated/licenses.json
node scripts/make-icons.mjs   # regenerate the PWA icons
```

`pnpm eval <filter>` runs the scripts in `test/eval`. They read private sample images (`SAMPLE_DIR`, default `D:/camera-example`) and write results to `internal/*.txt`, because console output is suppressed.

## Environment variables

Set in `.env.local` (see `.env.example`). They are read at build time, so the production build needs the same variables.

| Name | Purpose |
| --- | --- |
| `VITE_STATS_UPLOAD_ENDPOINT` | URL of the upload Worker's `/v1/upload-urls`. If empty, nothing is uploaded. Production: `https://bpim2-camera-upload.poyas.workers.dev/v1/upload-urls` |
| `VITE_TURNSTILE_SITE_KEY` | Turnstile site key for email sign-in (same value as BPIM2's `NEXT_PUBLIC_TURNSTILE_SITE_KEY`) |

## How a result is read

The camera path crops three regions with the guide frames and reads them with PaddleOCR (PP-OCRv6 via `ppu-paddle-ocr` / onnxruntime-web). It runs on the GPU (WebGPU) when the device has it, otherwise on the CPU (multi-threaded WASM), where the title and the score/judge regions are read in two workers at the same time. Importing an image goes through the same path: the app first reads the whole image once, finds fixed labels (judge labels, "SCORE", difficulty, "NOTES", the song title, …), fits them to a reference photo with a similarity transform, and places the three frames; the user corrects them and confirms, and the crops are read like a camera capture.

1. **Song-title band**: reads difficulty, level, and note count to narrow the song master, then matches the title and artist by edit distance. If that does not settle the chart, every chart is scored without narrowing (title × 3, artist, difficulty, level, notes × 1.5; misread digits such as "12" read as "2" get partial credit) and the top chart is taken when it leads the next one by 0.6 or more (`src/lib/songs/resolver.ts`). Reading passes: grayscale 1200 px, then the raw image at 900 px.
2. **Score**: the score and judge regions are read by a fixed plan of passes (`DEFAULT_PLAN` in `paddleRecognizer.ts`), stopping at the first pass after which the EX score is decided. The first two passes are cheap and use different preprocessing, so their agreement is real evidence: the cyan digits extracted with a per-image threshold (the brightest 35% of cyan-hued pixels, 300 px) and the raw image at 300 px. The judge table (PGREAT / GREAT / ...) gives PGREAT × 2 + GREAT as an independent cross-check, which also catches one-digit errors.
3. **Tilt correction (fallback)**: if the song is still unresolved, the tilt of the title lines is estimated (projection profile, ±15°), the crop is rotated, and it is read again. The last score and judge passes do the same when the EX is still undecided (skipped when the photo is not tilted). It is used only as a fallback.
4. If everything is certain, the result is shown without confirmation. Otherwise candidates are shown, then EX score chips, and manual input only as a last resort.

The OCR trace (which pass produced what) is kept with each training sample and shown in debug mode.

Models: `public/models/paddle` (small ≈ 31 MB as `.onnx` so WebGPU can load it, tiny ≈ 6 MB as `.ort`; fetched by `pnpm models:fetch`, served from the app so it works offline). `public/models/digits.json` (a small nearest-neighbor digit classifier) is only used by the evaluation scripts. The app downloads and caches the models and the onnxruntime-web runtime itself (Cache Storage `bpim2-ocr-assets-v1`, with a download progress toast); the CPU workers use the WASM-only runtime (≈ 15 MB) and the GPU worker the WebGPU runtime (≈ 29 MB), so only the one in use is fetched. Unused files can be deleted in Settings.

### Flow

```mermaid
flowchart TD
    A["Capture"] --> T1
    I["Import"] --> IF["Read the whole image once,<br/>place the frames automatically,<br/>user corrects them"] --> T1

    subgraph TITLE ["1. Song-title band"]
        T1["gray, 1200 px"] --> Q1{"Song resolved?"}
        Q1 -- "No, and difficulty or<br/>title text missing" --> T2["raw, 900 px"]
        T2 --> Q2{"Song resolved?"}
        Q2 -- "No" --> D["Estimate tilt (±15°)<br/>and rotate the crop"]
        D --> T3["deskewed: gray 1200 px"]
        T3 --> Q3{"Song resolved?"}
        Q3 -- "No" --> T4["deskewed: raw 900 px"]
    end

    Q1 -- "Yes" --> P1
    Q2 -- "Yes" --> P1
    Q3 -- "Yes" --> P1
    T4 --> P1

    subgraph SCORE ["2. Score and judge table (the EX is checked after every pass; the rest is skipped once it is decided)"]
        P1["score: cyan digits, per-image threshold, 300 px"] --> P2["score: raw, 300 px"]
        P2 --> P3["judge table, 700 px"]
        P3 --> P4["score: cyan digits, fixed threshold, 700 px"]
        P4 --> P5["score: same, only the digit row, 700 px"]
        P5 --> P6["score: raw, 400 px"]
        P6 --> P7["judge table, 1200 px"]
        P7 --> P8["deskewed score: cyan digits, 700 px<br/>(skipped if the photo is not tilted)"]
        P8 --> P9["deskewed judge table, 1200 px<br/>(skipped if not tilted)"]
    end

    P1 & P2 & P3 & P4 & P5 & P6 & P7 & P8 -. "EX decided" .-> R
    P9 --> R

    R["Resolve the chart from the song master<br/>(narrowed match, then the overall score<br/>if the chart is still unsettled)"] --> C{"Certain?"}
    C -- "Yes" --> OK["Show the result<br/>without confirmation"]
    C -- "Song unclear" --> CAND["Show candidates"]
    C -- "EX unclear" --> CHIP["Show EX candidate chips"]
    CAND --> MAN["Manual input as a last resort"]
    CHIP --> MAN
    R -. "OCR trace (lines, boxes, steps, resolvedAt)" .-> TR[("Training sample")]
```

On the CPU, the title band and the score/judge passes run in two workers, and the score/judge passes are requested ahead while the title is being read; passes that turn out to be unnecessary are cancelled. The result is the same as reading them in order. On the GPU there is one worker and the passes run in the order above.

How EX is decided (`src/lib/recognition/fromRegions.ts`, `paddle/fromPaddle.ts`, `consensus/engine.ts`):

- The EX is decided only by agreement between independent readings; the score field alone is never enough. First the consensus engine is asked (score field, judge table and the other sources). If it does not confirm a value, the EX is taken only when exactly one value comes out of the three fallbacks below:
  - a value that a cyan-digit reading and a raw reading both read confidently. Two passes with the same preprocessing tend to repeat the same mistake, so the plan has only one per-image-threshold pass, and it is paired with a raw pass first.
  - a value read confidently several times in the score field, if it does not contradict the PGREAT (see below). It is blocked by another value only if that value was read at least half as often.
  - an EX built from a PGREAT/GREAT pair in the judge table (see below), if it is within one digit of a score-field reading.
- A judge table whose PGREAT + GREAT + GOOD + BAD exceeds the note count is a misread and is not used (POOR is left out, since it includes empty POORs).
- An EX built from a PGREAT/GREAT pair (`approximatePairs`, EX = PGREAT × 2 + GREAT) is used only when:
  - PGREAT + GREAT is 90–100% of the note count, PGREAT is larger than GREAT, and the PGREAT was read with confidence 70 or more;
  - it is within one digit of a score-field reading, and no different score-field value within one digit was read with confidence 95 or more (then the judge table is the likely misread);
  - when the score field was read 3 times or more, at least 2 of those readings are within one digit of it.
  If a one-digit-different score-field value was read the same way twice or more, that value is taken instead of the pair's.
- Contradiction with the PGREAT (`consistentWithPg`): the largest judge-table number read with confidence 80 or more is taken as the PGREAT, the GREAT is worked back from the EX, and PGREAT + GREAT must be 90–100% of the note count. If no PGREAT was read, there is nothing to check against.
- If the score field confidently points to exactly one value and the decision is a different value, nothing is decided (a misread judge table must not beat a solid score-field reading).
- Final guards: an EX below 100 (a dropped leading digit) is not accepted unless the chart has fewer than 50 notes. Nor is a value when a one-character-different value was read in the score field at least as often (and at least twice), unless two non-score sources such as the judge table back it. The held values are offered as EX candidates instead.
- `rawFromRegions` still has a path that decides by a majority of score-field readings alone (`requireConsensus = false`, its default). The app always calls it with `requireConsensus = true` (`paddle/fromPaddle.ts`), so that path is only reached by older tests.

After every pass the app records whether the song and EX are already known (`steps` / `resolvedAt` in the OCR trace), so the stage that decided each result can be inspected afterwards. Accuracy and speed are measured on labeled samples with `pnpm eval ocrLab` (Node) and on a phone with the device test suite below.

## Song master

Loaded from BPIM2 `GET /api/v2/songs/master` at startup and cached. If the request fails (or before it is available), the bundled seed `public/data/songs-master.json` is used.

## Training data

Opt-in. When the user agrees to statistics, every read is stored on the device as soon as OCR finishes, whether it succeeded or failed (no confirmation needed): the cropped images (score, title, and judge regions, plus the USE OPTION and MISS COUNT areas when they are in the photo), the full photo, and the OCR trace. The full photo is redrawn as a JPEG (longest side up to 1920px, so EXIF such as location is dropped) and is used to train readers whose crop position is not settled yet, such as TIMING STATUS (FAST/SLOW). It is removed from the device once uploaded, and it is not included in the zip export. Confirming adds the values the user entered or picked (use option, miss count) to the label; these are the ground truth for teaching the app to read them. The use option falls back to `OFF` when it cannot be read, because the screen shows no USE OPTION line when no option is used. If "include images" is off, only `labels.json` is uploaded (the crops stay on the device); turning it on later uploads the images for samples that were sent without them. If the user later confirms the result, the confirmed values are added as the ground-truth label (`confirmed: true`) and the sample is uploaded again, overwriting the earlier one. Samples that were never confirmed have `confirmed: false` and null label fields. Cancelled reads are not collected; imported images are collected like camera reads (crops only). "Export" in Settings makes a zip (`labels.json` and images).

Upload (`src/lib/training/upload.ts`): when consent is given and `VITE_STATS_UPLOAD_ENDPOINT` is set, unsent samples are uploaded oldest first when a read finishes, on confirmation, on app start / setting change, and when the device comes back online. Failures stay in the queue and are retried. Samples are written to R2 as:

```
samples/<deviceId>/<sampleId>/{score.jpg, title.jpg, judge.jpg, useOption.jpg, missCount.jpg, full.jpg, labels.json}
```

`labels.json` includes the OCR trace (`ocr`): every line read, as `text(confidence)[x,y,w,h]` where the box is a 0–1 ratio of the image that was read (the crop; for deskewed title passes, the rotated image); `steps`, one entry per OCR pass (`title:gray1200`, `title:raw900`, `title:deskew:gray1200`, `title:deskew:raw900`, `judge:<width>`, `score:<mask><width>`) with the line count, elapsed ms, and the song / EX known after that pass; and `resolvedAt`, the first pass at which the song and the EX score were determined.

### Upload Worker (`worker/`)

A Cloudflare Worker that issues presigned R2 PUT URLs (hand-written SigV4 query signing with WebCrypto, `UNSIGNED-PAYLOAD`). The client sends `deviceId`, `id`, and the file names/sizes, then PUTs each file straight to R2. It validates IDs (`^[A-Za-z0-9_-]{8,64}$`), file names, and sizes (crops ≤ 512 KB, the full photo ≤ 2 MB, labels ≤ 16 KB). The declared size is signed as `Content-Length`, so R2 rejects a PUT whose body is a different size. It answers CORS only for allowed origins. There is no rate limit or authentication on URL issuance.

`POST /v1/video-upload-urls` is used by BPIM2's video analysis (when the user agrees to share for statistics). The body is `{ deviceId, id, video: { size, type }, result: { size } }`; it returns PUT URLs for the original video (mp4 / webm / mov / mkv, ≤ 1 GiB) and the analysis result (JSON, ≤ 4 MB), written to `videos/<deviceId>/<id>/{video.<ext>, result.json}`. Size and type are signed the same way.

Deploy:

```
cd worker
# variables in wrangler.jsonc: R2_BUCKET, ALLOWED_ORIGINS (comma-separated origins)
npx wrangler secret put R2_ACCOUNT_ID
npx wrangler secret put R2_ACCESS_KEY_ID
npx wrangler secret put R2_SECRET_ACCESS_KEY
npx wrangler deploy
```

The R2 bucket also needs a CORS rule that allows `PUT` with the `content-type` header from the same origins as `ALLOWED_ORIGINS`:

```
npx wrangler r2 bucket cors set <bucket> --file cors.json
```

Current deployment: Worker `bpim2-camera-upload`, bucket `bpim2cam`. Allowed origins in `wrangler.jsonc`: `https://bpi-cam.poyashi.me`, `http://localhost:5173`, and for BPIM2 `https://bpi2.poyashi.me`, `https://localhost:3001`, `http://localhost:3000` (the bucket CORS rule needs the same origins).

## Sign-in (Firebase)

`authDomain` is the app's own host, and `/__/auth/*` is proxied to `bpimv2.firebaseapp.com`. With a different domain, the browser's storage partitioning prevents the redirect result from being received. The Vite dev/preview server proxies it (it also works over Tailscale).

For each domain you use (test: `*.ts.net`, production: the app URL):

1. Firebase console > Authentication > Settings > Authorized domains: add the domain.
2. Add `https://<domain>/__/auth/handler` to each provider's redirect (callback) URI:
   - Google: Google Cloud console > Credentials > the OAuth client for Firebase > Authorized redirect URIs
   - X: Callback URI in the developer portal
   - LINE: Callback URL of the LINE Login channel
3. Email sign-in (with Turnstile) uses BPIM2's confirmation-mail API; the Turnstile token is verified by the BPIM2 server.
   - Set `VITE_TURNSTILE_SITE_KEY`.
   - Add the app's domain to the allowed hostnames of the Turnstile widget.
   - Add the app's origin (for example `https://camera.example.com`) to BPIM2's `EMAIL_LINK_ALLOWED_ORIGINS`. The link in the email may only return to `/signin.html` of a listed origin.
4. Production VPS (nginx example). Do not send COOP/COEP on `/__/auth/` or `/signin.html`.

```nginx
location /__/auth/ {
    proxy_pass https://bpimv2.firebaseapp.com;
    proxy_ssl_server_name on;
    proxy_set_header Host bpimv2.firebaseapp.com;
}
location /bpim2-api/ {
    # Authenticated BPIM2 API (user name, icon, ...). No CORS, so it is proxied same-origin.
    proxy_pass https://bpi2.poyashi.me/;
    proxy_ssl_server_name on;
    proxy_set_header Host bpi2.poyashi.me;
    # so that BPIM2's rate limit and Turnstile verification see the user's IP
    proxy_set_header X-Forwarded-For $remote_addr;
}
location = /signin.html {
    # no Cross-Origin-Opener-Policy / Cross-Origin-Embedder-Policy
}
location / {
    add_header Cross-Origin-Opener-Policy same-origin;
    add_header Cross-Origin-Embedder-Policy require-corp;
}
```

COOP/COEP are required for the multi-threaded WASM (the CPU path on devices without WebGPU). The Service Worker does not serve the app shell for navigations to `/__/auth/`.

## Testing on a phone (Tailscale)

The camera requires HTTPS, so use `tailscale serve`. If 443 is taken by another app, use 8443.

```
pnpm dev
tailscale serve --bg --https=8443 5183
# open https://<device>.<tailnet>.ts.net:8443 on the phone (same tailnet)
tailscale serve --https=8443 off   # stop publishing
```

While the dev server is running, the phone sends debug logs to the PC. They are printed in the terminal and appended to `internal/debug.log` (gitignored). Each line carries the phone's time and a tag:

- `read`: each stage of a read, with the time since the shot
- `ocr:title` / `ocr:pass`: each request to the OCR workers, its reply time, timeouts and restarts
- `camera`: opening and stopping the camera, play failures, track `ended`/`mute`, and the stall watchdog
- `net`: every `fetch` the phone makes (`→ POST /bpim2-api/…`, `← 200 123ms`, or `✗` with the reason). For BPIM2 `scores/manual` and every beat-seeker call, the sent and returned JSON is logged too (up to 1,500 characters). Auth headers and analytics are never logged
- `app` / `error`: going to the background and back, uncaught errors and unhandled rejections

Captured images go to `internal/captures`. Production builds send nothing.

### Device test suite (`test/device`)

Measures read time and accuracy on the phone itself, using the labeled samples (`internal/captures`, `internal/r2samples`, `internal/lab/truth.json`, `internal/master.local.json`; all gitignored). It reads them with the same workers and settings as the app (`createOcrSetup`), so the numbers include the real WASM/WebGPU runtime and the worker round trips.

```
pnpm bench:device                   # production build (+ the suite page), served on 5183
tailscale serve --bg --https=8443 5183
# open https://<device>.<tailnet>.ts.net:8443/test/device/ on the phone and press 始める
```

- `比べるもの`: `段階の構成` reads every sample with the current pass plan and the plan before #59, alternating A B B A so heat and background load affect both equally. `今の構成だけ` reads with the current plan only.
- Query parameters prefill the form: `?suite=plan&backend=cpu&set=r2&limit=20&device=pixel7&autostart=1`.
- The page shows the mean, median, top-10% time, OCR calls, and EX/song right/wrong/undecided against the truth. Each run is saved on the PC as `internal/device-bench/<time>-<device>-<backend>-<set>-<plan>.json`, and a summary row is added to `internal/device-bench/summary.tsv`.
- `pnpm dev` serves the page too (`/test/device/`), but the dev build is not optimized and uses the WebGPU runtime for the CPU path. Use `pnpm bench:device` for numbers you report.
- Keep the screen on and the browser in front while it runs (the page asks for a wake lock).

## Stack

Vite, React 19, TypeScript, Tailwind CSS v4, shadcn-style UI (Radix, vaul, sonner), idb (IndexedDB), PaddleOCR on onnxruntime-web, Firebase Auth, Google Tag Manager. Path alias: `@/` → `src/`.

## Status

- Real-photo auto-confirm rate has not been measured yet.
- The digit model has few samples (no 0, 2, 8), so it counts as a single vote.
- Title reading can still fail on strongly tilted photos or low-contrast (for example pink) titles; the tilt fallback reduces this.
- The upload endpoint has no rate limit or authentication.
