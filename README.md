# SysML v2 Language Server

[![npm](https://img.shields.io/npm/v/sysml-v2-lsp?logo=npm)](https://www.npmjs.com/package/sysml-v2-lsp)

[![SysML v2.0 Language Support VS Code Marketplace](https://img.shields.io/badge/Install-VS%20Code%20Marketplace-007ACC?logo=visual-studio-code)](https://marketplace.visualstudio.com/items?itemName=JamieD.sysml-v2-support)

A [Language Server Protocol (LSP)](https://microsoft.github.io/language-server-protocol/) implementation for [SysML v2](https://www.omgsysml.org/SysML-2.htm).

## Features

| Feature                 | Status | Description                                              |
| ----------------------- | ------ | -------------------------------------------------------- |
| **Diagnostics**         | ✅     | Syntax error reporting with red squiggles                |
| **Document Symbols**    | ✅     | Outline panel with SysML model structure                 |
| **Hover**               | ✅     | Element kind, type, and documentation on hover           |
| **Go to Definition**    | ✅     | Ctrl+Click navigation to declarations                    |
| **Find References**     | ✅     | Find all usages of a symbol                              |
| **Code Completion**     | ✅     | Keywords, snippets, and symbol suggestions               |
| **Semantic Tokens**     | ✅     | Rich, context-aware syntax highlighting                  |
| **Folding Ranges**      | ✅     | Collapsible `{ }` blocks and comments                    |
| **Rename**              | ✅     | Rename symbol and all references                         |
| **Semantic Validation** | ✅     | Unresolved types, invalid multiplicity, duplicates       |
| **Code Actions**        | ✅     | Quick-fixes: naming, doc stubs, empty enums, unused defs |
| **Complexity Analysis** | ✅     | Structural metrics, composite index, hotspot detection   |
| **Mermaid Preview**     | ✅     | 6 diagram types with auto-detect, focus, and diff modes  |
| **MCP Server**          | ✅     | AI-assisted modelling via `sysml-mcp` CLI                |

## Quick Start

### Unicode and unrestricted names

Use single quotes for names outside the ASCII basic-name syntax, for example
`attribute 'temperature Ω' : Real;`. Names may contain Unicode characters,
combining marks, spaces and escaped quotes or backslashes. Their spelling is
preserved without Unicode normalization (SysML 7.2.2; KerML 8.2.2.3).

Navigation, hover, references, rename and completions handle the whole quoted
name. Rename updates resolved workspace references, not comments, string literals,
usage names or unrelated same-named declarations. Completion and rename insert
the required quotes and escapes automatically; editor positions use UTF-16,
including after characters outside the Basic Multilingual Plane.

### Experimental text validation

`sysml/validateText` checks proposed document texts against the current workspace,
including unsaved documents, without opening documents or publishing diagnostics.
It is disabled by default. Enable `sysml.experimental.validateText.enabled` to use it.
Requests contain `documents`, an array of `{ uri, text }` entries. The response
contains each requested URI and its diagnostics, in request order.

The default limits are 5 documents, 200 lines per document, 8,192 characters per
document, and 16,384 characters across the request. Characters are UTF-16 code
units, so an emoji outside the Basic Multilingual Plane counts as two.
The corresponding settings are `maxDocuments`, `maxLines`, `maxCharacters` and
`maxTotalCharacters` under `sysml.experimental.validateText`.
Oversized requests fail with `InvalidParams` before parsing or changing cached
documents. Disabled requests fail with `MethodNotFound`.

Only requested documents are checked. Include an affected existing document
with its current text to check it too. Results use the server's existing
diagnostic checks; they do not certify complete SysML conformance.
Input limits reduce work but do not guarantee a fixed response time.

### Install from Marketplace

Install via the VS Code extension from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=JamieD.sysml-v2-support).

### Dev Container (recommended)

Open in GitHub Codespaces or VS Code Dev Containers — everything is pre-installed, including Python 3.13, Jupyter, and Node.js 22.

### Manual Setup

```bash
npm install && npm run build && npm test
```

### Development

```bash
npm run watch        # recompiles on file changes
# Then press F5 in VS Code to launch the extension + server
```

Use the **"Client + Server"** compound debug configuration to debug both sides simultaneously.
The TypeScript project and build scripts use `clients/vscode/` as the canonical extension source directory.

Build, watch and benchmark type-check scripts invoke the TypeScript 7.1.2 native compiler
(`@typescript/native`) explicitly. The `typescript` alias retains the TypeScript 6 API
required by ESLint, following [Microsoft's side-by-side guidance](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6-0).
Use `npm run compile` and `npm run typecheck:benchmarks` rather than relying on which
package supplies the shared `tsc` executable.

Release packaging downloads the pinned VS Code packaging CLI on demand, keeping its dependency tree out of normal development and CI installs:

```bash
npm run package
```

## Client Examples

The LSP server is language-agnostic. Three client implementations are included to demonstrate different integration patterns:

### VS Code Extension (`clients/vscode/`)

The primary client — a full VS Code extension using `vscode-languageclient`, communicating over IPC. Provides diagnostics, completions, hover, go-to-definition, semantic tokens, and all other LSP features directly in the editor.

### Web Client (`clients/web/`)

A browser-based SysML explorer with a Node.js HTTP bridge to the LSP server. Features a live editor with auto-analyse, diagnostics panel, symbol outline, and Mermaid diagram generation with zoom/pan.

```bash
make web             # build + start on http://localhost:3000
```

### Python Client (`clients/python/`)

A zero-dependency Python script and Jupyter notebook that drives the LSP over stdio — the same JSON-RPC protocol VS Code uses, with no framework overhead.

```bash
python3 clients/python/sysml_lsp_client.py                    # analyse all examples
python3 clients/python/sysml_lsp_client.py examples/bike.sysml # analyse a specific file
```

The Jupyter notebook (`sysml_lsp_demo.ipynb`) provides an interactive walkthrough of every LSP feature.

## Architecture

```
                         ┌───────────────────────────┐
                         │    Language Server        │
                         │    (Node.js process)      │
                         ├───────────────────────────┤
                         │ • ANTLR4 parser           │
                         │ • Diagnostics             │
                         │ • Symbols / hover         │
                         │ • Completions / rename    │
                         │ • Semantic tokens         │
                         │ • Go-to-def / references  │
                         └────────┬──────────────────┘
                                  │  LSP (JSON-RPC)
              ┌───────────────────┼────────────────────┐
              │                   │                    │
     ┌────────┴───────┐  ┌────────┴───────┐  ┌─────────┴──────┐
     │  VS Code (IPC) │  │  Web (HTTP)    │  │  Python (stdio)│
     │  Extension     │  │  Browser SPA   │  │  Script/Jupyter│
     └────────────────┘  └────────────────┘  └────────────────┘
```

### Project Structure

```
sysml-v2-lsp/
├── clients/
│   ├── vscode/             # VS Code extension (TypeScript)
│   ├── web/                # Browser SPA + Node.js HTTP bridge
│   └── python/             # Zero-dep Python client + Jupyter notebook
├── server/src/             # Language Server
│   ├── server.ts           # LSP connection, capability registration
│   ├── documentManager.ts  # Parse cache, document lifecycle
│   ├── parser/             # Parse pipeline
│   ├── symbols/            # Symbol table, scopes, element types
│   ├── providers/          # LSP feature implementations
│   ├── analysis/           # Complexity analyzer
│   └── mcp/                # Mermaid diagram generator
├── grammar/                # ANTLR4 grammar files (.g4)
├── sysml.library/          # SysML v2 standard library
├── benchmarks/             # Performance benchmark suite
│   ├── src/                # Runner, suites, reporters, utilities
│   ├── baselines/          # Saved baseline for regression detection
│   ├── results/            # JSON + Markdown output per run
│   └── fixtures/           # Synthetic .sysml files for benchmarking
├── examples/               # Example .sysml models
├── test/                   # Unit tests (vitest)
└── package.json            # Extension manifest + monorepo scripts
```

## Available Commands

```bash
make help             # Show all targets
make install          # Install all dependencies
make build            # Generate parser + compile + bundle
make watch            # Watch mode
make test             # Run unit tests
make lint             # ESLint
make package          # Build .vsix
make package-server   # Build server tarball for npm
make web              # Launch web client (http://localhost:3000)
make update-grammar   # Pull latest grammar, rebuild parsers + DFA snapshots
make update-library   # Replace the standard library with a SysML v2 release
make library-model    # Build the standard library's model again from the release's XMI
make dfa              # Regenerate the SysML and KerML DFA snapshots (after any grammar change)
make ci               # Full CI pipeline (lint + build + test)
make clean            # Remove build artifacts and the standard library work folder
make bench            # Run all benchmark suites (SUITE="parse" to select)
make bench-baseline   # Save a baseline from the stable suites
make bench-compare    # Compare two runs (BASE=<file|dir> HEAD=<file|dir>)
make bench-history    # Stable historical benchmark trends
```

## Benchmarks

A built-in benchmark suite measures parser, symbol table, LSP provider, memory, throughput, folder-load, and `sysml/validateText` performance. Results are written as both JSON and Markdown to `benchmarks/results/`.

### Running Benchmarks

```bash
npm run bench                                        # run all suites
npm run bench -- --suite parse --suite symbolTable   # specific suites
npm run bench -- --runs 10 --warmup 3                # custom iterations
npm run bench -- --output ./my-results               # custom output directory
npm run bench:compare -- --base <a> --head <b>       # compare two runs (used by CI)
npm run bench:history                                # stable historical trends
```

### Suites

| Suite         | What it measures                                                                        |
| ------------- | --------------------------------------------------------------------------------------- |
| `parse`       | Raw ANTLR parse time with syntax validation; warm runs include stale-snapshot recovery  |
| `symbolTable` | Document parse plus symbol build, and cached lookup latency                             |
| `providers`   | Batched provider latency over pre-parsed data with verified non-empty results           |
| `memory`      | Forced-GC retained-heap estimates; use for coarse trends, not precise allocation counts |
| `throughput`  | Syntax-valid lexer/parser throughput, including document-level stale-snapshot recovery  |
| `folderLoad`  | Workspace-style file discovery, parse, and symbol build                                 |
| `validateText` | Main-thread time of a `sysml/validateText` request by workspace, text and request size, and the rebuild it leaves for the next request |

### Regression Detection

Save a baseline, then compare future runs against it:

```bash
make bench-baseline                                            # save a baseline
npm run bench -- --suite symbolTable --suite folderLoad --compare   # compare, exit 1 on regression
```

Run the same suites for the baseline and comparison: suites share a process, so earlier suites slow later ones. The comparison uses the same stable metrics, verdicts, and thresholds as the pull request check: it warns above 15% and fails above 35%. Override the failure threshold with `--threshold <n>`. Baselines must come from the same Node version and platform.

### Viewing Results

Each run produces a JSON file and a Markdown report in `benchmarks/results/`. To convert an existing JSON result to Markdown:

```bash
npx tsx benchmarks/src/reporters/markdownReporter.ts benchmarks/results/<file>.json
```

Generate a historical report from saved JSON results with:

```bash
npm run bench:history
```

The history report tracks the stable metrics used by the pull request check, combining runs of the same commit and environment. Prefer medians and repeated runs for trend decisions; with the default five measured runs, p95 is indicative rather than statistically robust.

### Pull Request Performance Check

The CI `performance` job benchmarks the PR base and head on the same runner using the PR's benchmark harness, then compares the stable metrics:

```bash
npm run bench:compare -- --base <base.json|dir> --head <head.json|dir> --warn 15 --fail 35
```

Results appear in the job summary as a table, slowdowns above 15% raise warning annotations, regressions above 35% fail the job, and the raw JSON/Markdown reports are uploaded as the `benchmark-reports` artifact.

If the base cannot be benchmarked (for example, when a PR changes server APIs the harness calls), the comparison is skipped with a warning and the job passes; check the job summary before relying on a green result.

## Grammar Updates

The grammar files in `grammar/` are sourced from [daltskin/sysml-v2-grammar](https://github.com/daltskin/sysml-v2-grammar), pinned to `v2026.09.0` by `GRAMMAR_BRANCH` in the [Makefile](Makefile). To refresh that release, rebuild the parser, and regenerate the DFA snapshot:

```bash
make update-grammar
```

This fetches the pinned `.g4` files, runs `npm run build`, regenerates the DFA snapshots that eliminate the ANTLR4 cold-start penalty, one per parser (SysML and KerML), and recompiles them. `npm run update-grammar` delegates to this same workflow and also requires Make. Run `npm run build` afterwards to include the new snapshot in the server bundles.

To adopt a newer release, update `GRAMMAR_BRANCH` first. Do not edit downloaded grammar files, generated parser outputs or the DFA snapshots by hand: grammar corrections belong in the upstream generator. `make dfa` rebuilds the parser and regenerates just the snapshots from the current grammars; `npx tsx scripts/generate-dfa-snapshot.ts kerml` regenerates one language's.

## Standard Library Updates

The standard library in `sysml.library/` is a committed copy of a release tag (`YYYY-MM` or `YYYY-MM.N`) of [Systems-Modeling/SysML-v2-Release](https://github.com/Systems-Modeling/SysML-v2-Release); the release it comes from is recorded in `sysml.library/.element-ids.json`, next to the element IDs of the library. The server resolves names into the library through the library's model, `sysml.library/.sysml-library-model.json`: the library elaborated by ID from the release's XMI, which the update builds with the library. To move it to a release, and regenerate the DFA snapshots:

```bash
make update-library                       # the latest release
make update-library TAG=2026-10           # a given release
```

The release is downloaded into the git-ignored `.sysml-library-cache/`, and its element IDs are extracted and its model is built in a prepared copy there. If any step fails, `sysml.library/` is left as it was. Before replacing the library completely, the update backs up the old library in a `previous-*` directory in the cache and verifies the backup. If installation fails, it attempts to restore the old library and reports any restoration failure, including the backup's location.

After a failure, the cache and any prepared copy and backup are retained for inspection and recovery. The next update refuses to start while a `previous-*` backup remains. Inspect the retained files and restore the old library from its backup if needed before deleting the cache and retrying. **`make clean` also deletes this recovery data**, so do not run it before completing recovery. If no backup exists, the next update empties the cache before starting.

After a successful update, the prepared copy and backup are removed, and the cache is removed unless `make update-library KEEP_CACHE=1` (script option `--keep-cache`) keeps the downloaded release.

The scheduled **Library Release** workflow proposes updates only through its explicit `FORMAL_LIBRARY_RELEASE` cap, currently `2026-04`, matching the shipped formal-compatible library. Newer monthly development releases such as `2026-10` are not proposed automatically. Advance that cap only after verifying the release against the formal SysML/KerML specifications; manual `make update-library` remains unchanged and may select development libraries.

This workflow uses `RELEASE_TOKEN` for branch pushes and PR creation so the resulting PR triggers normal CI. The token needs access to this repository and **Contents: write** and **Pull requests: write** permissions (and any required organization approval). Workflow `permissions:` does not grant permissions to a personal access token. If PR creation fails, correct the token's permissions or replace the repository secret, then inspect existing PRs/branches before rerunning. Never share the token value. Switching to `GITHUB_TOKEN` also requires allowing Actions-created PRs in repository settings and handling its suppression of automatic CI triggers; it is not a drop-in permission fix.

To build the standard library model again for the library as it is, after a change of
the model's schema or of the parser, without replacing the library:

```bash
make library-model                        # from the recorded release's XMI, downloaded
make library-model XMI=<dir>              # from a release's sysml.library.xmi/ directory
make library-model KEEP_CACHE=1           # keep the downloaded XMI
```

The elaborated standard library model is checked against the element IDs in the XMI reference files; any XMI construct the generator does not handle stops it, named, and leaves the model as it was.

## Technology Stack

| Component | Technology                                                                       |
| --------- | -------------------------------------------------------------------------------- |
| Language  | TypeScript (strict mode)                                                         |
| Runtime   | Node.js ≥ 18                                                                     |
| Parser    | [antlr4ng](https://github.com/mike-lischke/antlr4ng)                             |
| Generator | [antlr-ng](https://github.com/nicklockwood/antlr-ng)                             |
| LSP       | [vscode-languageserver](https://github.com/microsoft/vscode-languageserver-node) |
| Bundler   | esbuild                                                                          |
| Tests     | vitest                                                                           |

## Related Projects

- [daltskin/sysml-v2-grammar](https://github.com/daltskin/sysml-v2-grammar) — Grammar for SysML v2
- [daltskin/VSCode_SysML_Extension](https://github.com/daltskin/VSCode_SysML_Extension) — VS Code extension with visualization
- [OMG SysML v2 Specification](https://github.com/Systems-Modeling/SysML-v2-Release)

## License

MIT
