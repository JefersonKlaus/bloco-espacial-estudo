import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Node 25+ ships its own global `localStorage`, which hides the one jsdom
// provides and breaks the UI tests. Older Node versions do not know the flag.
const nodeMajor = Number(process.versions.node.split('.')[0]);
const testExecArgv = nodeMajor >= 25 ? ['--no-webstorage'] : [];

// Builds the whole game into one self-contained dist/index.html,
// so players can open it without installing anything.
export default defineConfig({
  plugins: [viteSingleFile()],
  test: {
    globals: true,
    poolOptions: {
      forks: { execArgv: testExecArgv },
      threads: { execArgv: testExecArgv },
    },
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'server/**/*.ts'],
      reporter: ['text', 'html', 'json-summary'],
      // CI fails if any line, branch or function of src/ is left untested.
      thresholds: { lines: 100, statements: 100, branches: 100, functions: 100 },
    },
  },
});
