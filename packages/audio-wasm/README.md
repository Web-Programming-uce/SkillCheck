# Local audio signal analysis

The package computes RMS amplitude and the fraction of finite PCM samples whose absolute amplitude is at most 0.01. Samples are Float32, with an f64/JavaScript Number accumulator. An empty or invalid-only buffer has zero valid samples, zero RMS and a silence ratio of one. Valid zero-valued input is measured silence. The UI uses all decoded channels and reports an unavailable measurement when there is no usable PCM.

From the repository root, use Rust 1.100.1, target `wasm32-unknown-unknown`, wasm-pack 0.15.1, and the pinned pnpm installation.

```sh
cargo test --locked --manifest-path packages/audio-wasm/Cargo.toml
pnpm --filter @skillcheck/audio-wasm build:wasm
pnpm --filter @skillcheck/audio-wasm test:parity
pnpm --filter @skillcheck/web build
```

Native packaging uses this same Vite bundle. Run `build:wasm` before local Capacitor sync or the desktop build wrapper. CI builds the generated JavaScript and Wasm assets once and uses them in both native jobs. The web Dockerfile builds from the same locked crate. A frontend build without the generated files uses JavaScript. The same fallback applies when loading, compiling or executing Wasm fails. Correctly decoded audio is required for either implementation.

The recording screen only analyzes local preview PCM. Its measurement does not affect upload, review, recorded data or scoring. Wasm loading uses same-origin assets and explicit CSP support on all three clients. The browser can instantiate buffered bytes when a WebView returns a generic content type.

## Benchmark

```sh
pnpm --filter @skillcheck/web exec vite build ../../packages/audio-wasm/benchmark --base ./ --outDir ../../../artifacts.tmp/audio-benchmark
node tests/wasm/benchmark.mjs artifacts.tmp/audio-benchmark
```

Use an absolute output directory for local benchmarking or keep the two paths relative to the benchmark and repository roots respectively. The runner can connect to a real WebView2 using `SKILLCHECK_WEBVIEW_CDP` when an isolated Tauri build serves the same fixture at `/benchmark/index.html`. The fixture is not part of the product bundle.
