import { defineConfig } from 'vite';

// '../..' is the repository root, relative to apps/skeleton-bench (where Vite runs).
// It lets the dev server serve packages/pathkit/src from outside the app root.
//
// legalComments: 'eof' keeps the "@license ... Three.js Authors ... MIT" comment of Three.js at the end of the built
// JavaScript file. Three.js is MIT-licensed, and the MIT licence requires its copyright and permission notice to stay in
// copies of the software, so a bundle that drops the comment would not meet it. The Shot Rail test
// (apps/shot-rail/test/build/licence-notice.test.ts) checks this line for both apps.
export default defineConfig({
  base: '/PathKit/skeleton-bench/',
  esbuild: { legalComments: 'eof' },
  server: {
    fs: {
      allow: ['../..'],
    },
  },
});
