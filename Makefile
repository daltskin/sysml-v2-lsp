.PHONY: help install update-deps generate build watch test lint package package-server test-package clean update-grammar dfa update-library library-model ci web bench bench-baseline bench-compare bench-history

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'

install: ## Install all dependencies
	npm install

update-deps: ## Update npm dependencies (root + sub-packages) and audit for vulnerabilities
	@echo "📦 Updating dependencies..."
	npm update
	cd server && npm update
	cd clients/vscode && npm update
	@echo ""
	@echo "🔍 Auditing for vulnerabilities..."
	npm audit
	cd server && npm audit
	cd clients/vscode && npm audit
	@echo ""
	@echo "✅ Dependencies updated and audited"

generate: ## Generate TypeScript parser from ANTLR4 grammar
	npm run generate

build: ## Compile TypeScript and bundle with esbuild
	npm run build

watch: ## Watch mode for development
	npm run watch

test: ## Run unit tests (vitest)
	npm run test

lint: ## Run ESLint
	npm run lint

package: ## Build VSIX for distribution
	npm run package

package-server: ## Build server tarball for use in other extensions
	npm run package:server
	@echo ""
	@echo "✅ Server package created:"
	@ls -lh sysml-v2-lsp-*.tgz
	@echo ""
	@echo "Install in your extension with:"
	@echo "  npm install ./path/to/sysml-v2-lsp-*.tgz"
	@echo "  — or —"
	@echo "  npm install github:daltskin/sysml-v2-lsp"

test-package: package-server ## Test npm package in a simulated consumer project
	@echo "📦 Testing npm package as a consumer..."
	@rm -rf /tmp/sysml-test-pkg
	@mkdir -p /tmp/sysml-test-pkg
	@cd /tmp/sysml-test-pkg && npm init -y > /dev/null 2>&1
	@cd /tmp/sysml-test-pkg && npm install "$$(ls -t $(CURDIR)/sysml-v2-lsp-*.tgz | head -1)" --silent 2>&1
	@cd /tmp/sysml-test-pkg && node -e " \
		const pkg = require('sysml-v2-lsp'); \
		const fs = require('fs'); \
		const { fork } = require('child_process'); \
		let ok = true; \
		for (const [name, p] of Object.entries(pkg)) { \
			const exists = fs.existsSync(p); \
			console.log(exists ? '  ✅' : '  ❌', name, '→', p); \
			if (!exists) ok = false; \
		} \
		if (!ok) { console.log('❌ Missing files'); process.exit(1); } \
		const model = require('path').join(require('path').dirname(pkg.serverPath), '..', '..', 'sysml.library', '.sysml-library-model.json'); \
		if (!fs.existsSync(model)) { console.log('❌ Missing the standard library model', model); process.exit(1); } \
		console.log('  ✅ standard library model →', model); \
		const child = fork(pkg.serverPath, ['--stdio'], { silent: true }); \
		child.on('error', e => { console.log('❌ Fork failed:', e.message); process.exit(1); }); \
		setTimeout(() => { \
			console.log('  ✅ server.js forks and runs (pid', child.pid + ')'); \
			child.kill(); \
			console.log(''); \
			console.log('✅ npm package test passed'); \
			process.exit(0); \
		}, 2000); \
	"
	@rm -rf /tmp/sysml-test-pkg

clean: ## Clean build artifacts and the standard library work folder
	npm run clean
	rm -rf .sysml-library-cache

GRAMMAR_REPO := daltskin/sysml-v2-grammar
GRAMMAR_BRANCH := v2026.10.0
GRAMMAR_BASE_URL := https://raw.githubusercontent.com/$(GRAMMAR_REPO)/$(GRAMMAR_BRANCH)/grammar

update-grammar: ## Pull pinned grammar release, rebuild parser, and regenerate DFA snapshot
	@echo "📥 Fetching grammar from $(GRAMMAR_REPO)..."
	curl -fsSL $(GRAMMAR_BASE_URL)/SysMLv2Lexer.g4 -o grammar/SysMLv2Lexer.g4
	curl -fsSL $(GRAMMAR_BASE_URL)/SysMLv2Parser.g4 -o grammar/SysMLv2Parser.g4
	curl -fsSL $(GRAMMAR_BASE_URL)/KerMLLexer.g4 -o grammar/KerMLLexer.g4
	curl -fsSL $(GRAMMAR_BASE_URL)/KerMLParser.g4 -o grammar/KerMLParser.g4
	@echo "✅ Grammar files updated from $(GRAMMAR_REPO)"
	@echo ""
	@echo "🔧 Rebuilding parser and DFA snapshot..."
	npm run build
	npx tsx scripts/generate-dfa-snapshot.ts
	npm run compile
	@echo "✅ DFA snapshot regenerated"

dfa: build ## Regenerate the DFA snapshot (run after any grammar change)
	npx tsx scripts/generate-dfa-snapshot.ts
	npm run compile
	@echo "✅ DFA snapshot regenerated"

update-library: ## Replace the standard library with a SysML v2 release (TAG=2026-10; default: the latest; KEEP_CACHE=1 keeps the download), extract its element IDs, build its model and regenerate the DFA snapshots
	npx tsx scripts/update-library.ts $(TAG) $(if $(KEEP_CACHE),--keep-cache)
	$(MAKE) dfa

library-model: ## Build the standard library's model (sysml.library/.sysml-library-model.json) again, as update-library does, from the recorded release's XMI (XMI=<dir>; default: downloaded, and removed after a build that worked unless KEEP_CACHE=1)
	npx tsx scripts/library-model.ts $(XMI) $(if $(KEEP_CACHE),--keep-cache)

ci: lint build test ## Full CI pipeline

bench: ## Run benchmarks (SUITE="parse symbolTable" to select suites, BENCH_ARGS for extra flags)
	npm run bench -- $(foreach s,$(SUITE),--suite $(s)) $(BENCH_ARGS)

bench-baseline: ## Save a baseline from the stable suites used by the PR check
	npm run bench -- --suite symbolTable --suite folderLoad --baseline

bench-compare: ## Compare two benchmark runs (BASE=<file|dir> HEAD=<file|dir>)
	@if [ -z "$(BASE)" ] || [ -z "$(HEAD)" ]; then echo "Usage: make bench-compare BASE=<file|dir> HEAD=<file|dir>"; exit 2; fi
	npm run bench:compare -- --base "$(BASE)" --head "$(HEAD)"

bench-history: ## Write stable benchmark trends to benchmarks/results/HISTORY.md
	npm run bench:history

web: build ## Launch the web client (http://localhost:3000)
	@echo "🌐 Starting SysML v2 web client on http://localhost:3000 ..."
	node clients/web/server.mjs
