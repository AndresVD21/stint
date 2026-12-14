/// <reference types='vitest' />
import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';

// `vitest run --mode exercise` runs only the hands-on exercise specs (docs/exercises/README.md).
export default defineConfig(({ mode }) => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/libs/feature-projects',
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [angular()],
  // Uncomment this if you are using workers.
  // worker: {
  //  plugins: [],
  // },
  test: {
    name: 'feature-projects',
    watch: false,
    globals: true,
    environment: 'jsdom',
    include:
      mode === 'exercise'
        ? ['src/**/*.exercise.spec.ts']
        : ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    exclude:
      mode === 'exercise'
        ? []
        : ['**/*.exercise.spec.ts', '**/node_modules/**'],
    passWithNoTests: true,
    setupFiles: ['src/test-setup.ts'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: '../../coverage/libs/feature-projects',
      provider: 'v8' as const,
    },
  },
}));
