import { lazy, Suspense } from "react"
import { Route, Routes } from "react-router-dom"
import { useScrollPosition } from "./hooks/useScrollPosition"
import { LandingPage, CodeEditorPage, NotFound } from "./pages/page.ts"

const DocsNotLoaded = () => (
  <p className="p-8">
    The docs couldn't be loaded. Check your connection, then{' '}
    <button type="button" className="cursor-pointer text-azure underline" onClick={() => location.reload()}>reload the page</button>.
  </p>
)

// The docs are a third of the site, so they only load when someone opens them.
const Docs = lazy(() => import("./pages/Docs.tsx").catch(() => ({ default: DocsNotLoaded })))

function App() {
  useScrollPosition()

  return (
    <Suspense>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/docs" element={<Docs />} />
        <Route path="/docs/:slug" element={<Docs />} />
        <Route path="/z-studio/code-editor" element={<CodeEditorPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}

export default App
