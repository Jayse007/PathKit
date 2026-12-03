import { defineConfig } from 'vite';

// '../..' is the repository root, relative to apps/shot-rail (where Vite runs).
// It lets the dev server serve packages/pathkit/src from outside the app root.
//
// legalComments: 'eof' keeps the "@license ... Three.js Authors ... MIT" comment of Three.js at the end of the built
// JavaScript file. Three.js is MIT-licensed, and the MIT licence requires its copyright and permission notice to stay in
// copies of the software, so a bundle that drops the comment would not meet it. test/build/licence-notice.test.ts checks this
// line.
export default defineConfig({
  base: '/PathKit/shot-rail/',
  esbuild: { legalComments: 'eof' },
  server: {
    fs: {
      allow: ['../..'],
    },
  },
});
