# Z Studio client

The web IDE, landing page and in-app docs, built with React, TypeScript, Vite and Tailwind CSS.

- `src/pages/` holds the pages and `src/components/Layout/` the parts of the editor.
- Z-- programs are compiled and run in `src/workers/zmm.worker.ts`, using the compiler in `../Compiler/src`.
- The other languages go through the server at `VITE_API_BASE_URL`, set in `client/.env`.

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # type check, then build into dist/
npm run lint
```

See the [main readme](../Readme.md) for the rest of the project.
