import type { Plugin, UserConfig } from 'vite'

export type ClientOptions = {
  jsxImportSource?: string
  assetsDir?: string
  input?: string[]
}

const defaultOptions: Required<ClientOptions> = {
  jsxImportSource: 'hono/jsx/dom',
  assetsDir: 'static',
  input: ['/app/client.ts'],
}

type ConfigContext = {
  meta?: {
    rolldownVersion?: string
  }
}

function client(options?: ClientOptions): Plugin {
  return {
    name: 'honox-vite-client',
    apply: (_config, { command, mode }) => {
      if (command === 'build' && mode === 'client') {
        return true
      }
      return false
    },
    config(this: ConfigContext | void) {
      const jsxImportSource = options?.jsxImportSource ?? defaultOptions.jsxImportSource
      const build = {
        rollupOptions: {
          input: options?.input ?? defaultOptions.input,
        },
        assetsDir: options?.assetsDir ?? defaultOptions.assetsDir,
        manifest: true,
      }

      if (this?.meta?.rolldownVersion) {
        return {
          build,
          oxc: {
            jsx: {
              importSource: jsxImportSource,
            },
          },
        } as Omit<UserConfig, 'plugins'>
      }

      return {
        build,
        esbuild: {
          jsxImportSource,
        },
      } as Omit<UserConfig, 'plugins'>
    },
  }
}

export default client
