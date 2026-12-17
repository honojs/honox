import mdx from '@mdx-js/rollup'
import { defineConfig } from 'vite'
import path from 'path'
import honox from '../src/vite'

export default defineConfig({
  oxc: {
    jsx: { runtime: 'automatic', importSource: 'hono/jsx', development: false },
  },
  resolve: {
    alias: {
      'honox/vite': path.resolve(__dirname, '../src/vite'),
    },
  },
  plugins: [
    honox({
      entry: './app/server.ts',
    }),
    mdx({
      jsxImportSource: 'hono/jsx',
    }),
  ],
})
