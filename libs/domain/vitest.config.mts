import { defineConfig } from 'vitest/config';

// `vitest run --mode exercise` runs only the hands-on exercise specs (docs/exercises/README.md).
export default defineConfig(({ mode }) => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/libs/domain',
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    name: 'domain',
    watch: false,
    globals: true,
    environment: 'node',
    include:
      mode === 'exercise'
        ? ['src/**/*.exercise.spec.ts']
        : ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    exclude:
      mode === 'exercise'
        ? []
        : ['**/*.exercise.spec.ts', '**/node_modules/**'],
    passWithNoTests: true,
    reporters: ['default'],
    coverage: {
      reportsDirectory: '../../coverage/libs/domain',
      provider: 'v8' as const,
    },
  },
}));
