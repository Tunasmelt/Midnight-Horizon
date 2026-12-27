import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
// The game loads three.js from vendor/ through an import map; tests use the same file.
export default defineConfig({
  resolve: { alias: [{ find: /^three$/, replacement: fileURLToPath(new URL('./vendor/three.module.min.js', import.meta.url)) }] },
  test: { environment: 'node', testTimeout: 30000, include: ['tests/**/*.test.{js,mjs}'] },
});
