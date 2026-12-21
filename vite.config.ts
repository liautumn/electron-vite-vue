import fs from 'node:fs'
import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import electron from 'vite-plugin-electron/simple'
import pkg from './package.json'

const electronExternals = Object.keys(pkg.dependencies ?? {})

export default defineConfig(({command, mode}) => {
    fs.rmSync(new URL('./dist-electron', import.meta.url), {recursive: true, force: true})

    const isServe = command === 'serve'
    const isBuild = command === 'build'
    // build:test（--mode test）保留 sourcemap 且不压缩，便于调试
    const isDebugBuild = mode === 'test'
    const minify = isBuild && !isDebugBuild

    return {
        build: {
            sourcemap: isDebugBuild,
            minify: !isDebugBuild,
        },
        plugins: [
            vue(),
            electron({
                main: {
                    entry: 'electron/main/index.ts',
                    vite: {
                        build: {
                            sourcemap: isServe || isDebugBuild,
                            minify,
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
                            sourcemap: isServe ? 'inline' : isDebugBuild,
                            minify,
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
