# Volta AI

A local-first AI workspace with a particle hologram, an optional Pepper’s Ghost
display, and live diagnostics. Volta runs model inference through Ollama on your
computer. Desktop tools require approval in a local terminal.

[Operator guide](VOLTA.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## What runs where

| Component | Responsibilities |
| --- | --- |
| Browser | Task plans, activity feed, document excerpts, workspace files, canvas rendering and optional camera tracking |
| Next.js | Serves the workspace and accepts bounded diagnostic samples at `/api/monitor`, with JSON snapshots and an SSE stream |
| Desktop companion | Routes model requests to Ollama, streams replies, checks tool calls and prompts for desktop approval |
| Optional Windows tools | Inspect a public HTTPS page in an isolated Edge window or launch Calculator or Notepad |

The UI monitor does **not** receive prompts, attachments, camera frames or
screenshots. Workspace data stays in the tab until you export a plaintext
`.volta.json` file. Export before you reload. Browser dictation may use a
remote speech service.

## Quick start

Use Node.js 24.22.3 and pnpm 10.34.3. The bundled avatar and hand tracking assets are included in a standard clone.

```sh
git clone https://github.com/1849Harsh/volta-ai.git
cd volta-ai
```

### Run the companion tests independently

From the repository root:

```sh
pnpm --dir companion install --ignore-workspace --frozen-lockfile
pnpm --dir companion test
```

No model download, CMS credentials, camera or Windows installation is needed
for the automated tests. Keep `src/lib/telemetry.ts` alongside the companion
in the checkout; the tests cover that shared contract.

### Run the workspace

The full web app uses the Figma-managed Next.js and Payload runtime. Import
the repository into Figma Make with its backend connected. The `.figma/make`
scripts install dependencies and launch the preview. A source checkout alone
does not include the managed database, services or platform secrets.

Open **System check** to inspect UI health without starting an AI model.
For a projection, choose **Pepper’s Ghost**, select the reflection axis and
press **Start projection**. Press Escape to return.

### Connect Ollama

1. Install [Ollama](https://ollama.com/), keep it on loopback, and pull a tool-capable model such as `ollama pull qwen3:8b`.
2. In Volta, open **Settings → Ollama & desktop tools**. Note your exact trusted app origin.
3. After the companion install above, run the following command, replacing the example origin:

   ```sh
   node companion/server.ts https://your-trusted-app-origin.example
   ```

4. Select **Connect to Ollama**. Keep the interactive terminal open. Review each desktop request before approving it.

Edge inspection requires Microsoft Edge and a model supporting both vision and
tools. Neither the models nor Edge ship in this repository. See the
[operator guide](VOLTA.md) for the full setup, permission model and known limits.

## Repository map

```text
.github/                     Issue forms, pull request template and optional CI
.figma/make/                 Managed web app lifecycle
companion/                   Local Node service, standalone package and tests
public/vision/               On-device hand tracking model and WASM runtime
src/app/(frontend)/          Next.js workspace and monitoring endpoint
src/app/(payload)/           Managed CMS routes
src/collections/             Payload collections
src/components/              Agent state, workspace, hologram and gestures
src/lib/telemetry.ts         Shared metric validation and health checks
VOLTA.md                     Setup, operating limits and research references
```

## Enable continuous integration

The [GitHub Actions template](.github/companion-ci.yml) runs the standalone
companion and telemetry tests on pushes and pull requests. A maintainer with
workflow permissions can enable it by moving it to
`.github/workflows/companion.yml` on the default branch.

## Scope

The monitor keeps process-local snapshots, not a distributed event history.
Confidence measures execution checks, not factual accuracy. Undo restores
workspace state, not desktop actions. Physical alignment, camera performance,
local models and Windows integrations require testing on your hardware.

## License

Original Volta code is available under the [MIT License](LICENSE).
Bundled components and external services retain their own terms; see
[third-party notices](THIRD_PARTY_NOTICES.md).
