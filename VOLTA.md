# Volta operator guide

## Operating modes

The static Next.js page `/` runs the workspace. Its live `/api/monitor` route
uses the Node runtime. A **separate desktop process** connects the page to an
Ollama installation on the computer running the browser. Never deploy that
process on the public web or expose Ollama to the network.

No companion is needed for the UI check, reflection mode, hand tracking, template
planning, notes or extractive text summaries. The green system indicator refers
to the UI monitor, not to model availability. The active project lives in the
tab, not Payload. **Export a file before closing or reloading** and open it again
to resume. It is plaintext and includes outputs, which can quote private files.
Only open trusted project files. Attachments are separate, limited to 32 KB
of text (TXT/MD/CSV/JSON), and stay attached until removed or projects change.
Project memory is explicit. The style action infers length and structure from
a selected output, not a fine-tune. Undo restores project content and the prior
task, up to ten changes in the current workspace. It does not undo external
effects, file downloads, camera use, or previously launched apps.

## Desktop setup

1. Use Node.js 24.22.3 or later. Install Ollama locally, keep its default
   loopback listener, disable cloud features (`OLLAMA_NO_CLOUD=1` in the
   Ollama process environment), and install a tool-capable model, for example
   `ollama pull qwen3:8b`. Use a local **vision and tools** capable model
   for Edge. The router uses installed model names as hints; capabilities
   depend on the exact model and Ollama version. Select manually if needed.
2. In a checkout with dependencies installed, run the command shown in
   **Settings → Ollama & desktop tools** in an interactive terminal. The
   argument must be the exact trusted app origin, not the editor URL.
   For a standalone installation, copy `companion/server.ts` into an empty
   folder on the Windows computer, run `npm init -y`, `npm pkg set type=module`,
   `npm install playwright-core@1.66.1`, and then
   `node server.ts https://your-trusted-app-origin.example` with the real origin.
   Keep this terminal open only while using Volta.
3. Choose **Connect to Ollama**. Allow the browser's local network permission
   only for the trusted app. If an embedded frame cannot request permission,
   use the app in a top-level window. Do not disable browser security.
4. Run a simple prompt. Try “Open Windows Calculator” or “Inspect this page
   in Edge: https://example.org/”. Read and confirm each desktop action in
   the terminal with `YES`. Without an interactive approval it is denied.
   A browser run uses an isolated Microsoft Edge window and closes it after
   collecting one viewport and element bounds. Third-party resources are
   restricted; some sites will not render completely. Only inspect trusted
   public pages. No signed-in session, generic command execution, arbitrary
   program launcher, click automation or accessibility control is provided.

The companion binds to `127.0.0.1:4318` and accepts a single approved browser
origin, custom client header, one active request, fixed-size inputs and at
most five generation rounds. Calls to each tool are single-use within a task.
Its fixed upstream is `127.0.0.1:11434`. The browser sends local context with
model requests (task, document, project preferences, recent task excerpts and
metrics). The UI does not show raw model thinking. A completed stream and tool
receipts are execution checks, not an independent fact check. Review output.
The timeout is three minutes, with sixty seconds for each approval. Stopping
generation cannot retract an approved launch. Do not use on an untrusted or
shared host: origin checks are not authentication against local processes.

## Monitoring and recovery

`POST /api/monitor` accepts `Sample` in `src/lib/telemetry.ts`, including phase,
active tool, confidence, ghost state, errors, and aggregate counters. It returns
a sequenced snapshot. `GET` returns the latest snapshot; with
`Accept: text/event-stream` it sends snapshots live. All require the same
random per-tab `x-volta-channel` header. Inspect a monitor request locally
in developer tools for that tab's value. Don't share it. Updates never include
text, screenshots, camera data or tool arguments. Anonymous metrics are
untrusted; never authorize actions using them.

Channels are ephemeral and process-local (256 channels, four listeners each,
60 seconds idle expiry on subsequent requests). Streams rotate every 55 seconds,
heartbeat every ten seconds, and reconnect with the newest available state.
Proxies may buffer streams and replicas may not share a channel. POST responses
still provide independent snapshots. For multi-instance use, add authenticated
shared pub/sub, rate limiting and retention policy before deployment. System
logs record health transitions without user content. The browser retains 150
activity events. There is no durable replay of in-flight inference after restart.
On interruption, review effects, reconnect and resubmit explicitly.

The canvas adapts particle density to visible frame cadence and honors reduced
motion. Draw timing is CPU work, not GPU duration. Heap values are approximate
when available. In projection mode, a simple pixel check tests emitter light
and black margin. It is not a full screenshot baseline or a physical sensor.
Use a dark environment and angled reflector; test both axes with your actual
display. Move the pointer to reveal controls, or press Escape. Hands are sampled
locally, at most about 11 times a second. A pinch needs three consecutive
samples. Voice recognition is an independent, opt-in browser service that
may transmit audio. For strictly local input, type instead.

## Checks and source notes

- `node --test companion/server.test.mjs` runs deterministic routing, safety,
  stream parsing, mock model loop, and health validation checks.
- `pnpm exec tsc --noEmit --incremental false` checks the web and desktop code.
- `figma make verify-deploy` validates the managed production artifacts.
- Before relying on a machine, validate permission denial, camera teardown,
  a cancelled tool run, actual Edge screenshots, model compatibility, and a
  long projection session at the target resolution. Keep the machine awake.

Design references: [Ollama chat streaming](https://docs.ollama.com/api/streaming),
[tool calling](https://docs.ollama.com/capabilities/tool-calling),
[loopback configuration](https://docs.ollama.com/faq),
[SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events),
[rAF](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame),
[PerformanceObserver](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver),
[WebGL budgeting](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices),
[screen metadata](https://developer.mozilla.org/en-US/docs/Web/API/ScreenDetailed),
[Microsoft Edge](https://learn.microsoft.com/en-us/microsoft-edge/playwright/),
[browser isolation](https://playwright.dev/docs/browser-contexts),
[OpenTelemetry](https://opentelemetry.io/docs/concepts/signals/logs/).
Gesture assets in `public/vision` are the
[Google MediaPipe hand landmark model](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task)
and corresponding SIMD runtime from `@mediapipe/tasks-vision` 0.10.35
([hand tracking guide](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js),
[Apache 2.0 license](https://www.apache.org/licenses/LICENSE-2.0)).
