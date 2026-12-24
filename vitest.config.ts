import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['test/unit/**/*.test.ts'],
        setupFiles: ['test/unit/standardLibrary.setup.ts'],
        globals: true,
        environment: 'node',
        testTimeout: 30000,
        hookTimeout: 30000,
    },
});
