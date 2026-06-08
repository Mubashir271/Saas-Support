import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  server: {
    port: 5173,
  },
  ...(command === 'build'
    ? {
        build: {
          lib: {
            entry: 'src/main.ts',
            name: 'SaaSWidget',
            fileName: 'widget',
            formats: ['iife'],
          },
          rollupOptions: {
            output: { inlineDynamicImports: true },
          },
          target: 'es2017',
          minify: true,
        },
      }
    : {}),
}));
