import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), 
    tailwindcss()],
    resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // The Z-- compiler is plain JavaScript, so the browser runs the same code as the server.
      "@compiler": path.resolve(__dirname, "../Compiler/src"),
    },
  },
  server: {
    fs: { allow: [".."] },
  },
})
