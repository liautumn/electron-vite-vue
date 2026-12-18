import fs from 'node:fs'
import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import electron from 'vite-plugin-electron/simple'
import pkg from './package.json'

const electronExternals = Object.keys(pkg.dependencies ?? {})

export default defineConfig(({command}) => {
    fs.rmSync(new URL('./dist-electron', import.meta.url), {recursive: true, force: true})

    const isServe = command === 'serve'
    const isBuild = command === 'build'

    return {
        plugins: [
            vue(),
            electron({
                main: {
                    entry: 'electron/main/index.ts',
                    vite: {
                        build: {
                            sourcemap: isServe,
                            minify: isBuild,
                            outDir: 'dist-electron/main',
                            rolldownOptions: {
                                external: electronExternals,
                            },
                        },
                    },
                },

                preload: {
                    input: 'electron/preload/index.ts',
                    vite: {
                        build: {
                            sourcemap: isServe ? 'inline' : false,
                            minify: isBuild,
                            outDir: 'dist-electron/preload',
                            rolldownOptions: {
                                external: electronExternals,
                            },
                        },
                    },
                }
            }),
        ],
        server: {
            host: '0.0.0.0',
            port: 5173,
        },
        clearScreen: false,
    }
})
