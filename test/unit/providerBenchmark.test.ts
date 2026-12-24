import { describe, expect, it } from 'vitest';
import { runProviderSuite } from '../../benchmarks/src/suites/providers.bench.js';

describe('provider benchmark preflight', () => {
    it('keeps the invalid fixture from making valid hover and definition targets ambiguous', () => {
        const report = runProviderSuite({ runs: 1, warmup: 0, operationsPerRun: 1 });
        const hovers = report.results.filter(result => result.name.startsWith('hover/'));
        expect(hovers).toHaveLength(3);
        for (const hover of hovers) expect(hover.meta).toEqual({ hasResult: true });
        expect(report.results.find(result => result.name === 'definition')?.meta).toEqual({ hasResult: true });
    });
});
