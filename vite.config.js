import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ command }) => {
    const base = command === 'serve' ? '/' : '/tracker/';

    return {
        plugins: [
            react(),
            VitePWA({
                strategies: 'injectManifest',
                srcDir: 'src',
                filename: 'sw.js',
                injectRegister: 'auto',
                registerType: 'autoUpdate',
                scope: base,
                workbox: {
                    globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,ttf}'],
                },
                manifest: {
                    name: 'Shopee Tracker',
                    short_name: 'Tracker',
                    description: 'Shopee order tracking dashboard',
                    start_url: base,
                    scope: base,
                    display: 'standalone',
                    theme_color: '#121212',
                    background_color: '#121212',
                    icons: [
                        {
                            src: 'android-chrome-192x192.png',
                            sizes: '192x192',
                            type: 'image/png'
                        },
                        {
                            src: 'android-chrome-512x512.png',
                            sizes: '512x512',
                            type: 'image/png'
                        },
                        {
                            src: 'android-chrome-512x512.png',
                            sizes: '512x512',
                            type: 'image/png',
                            purpose: 'maskable'
                        }
                    ]
                }
            })
        ],
        base,
        server: {
            port: 5173,
            proxy: {
                '/api': {
                    target: 'http://localhost:3001',
                    changeOrigin: true
                }
            }
        }
    };
});
