import { useLayoutEffect } from "react"
import { Route, Routes, useLocation, useNavigationType } from "react-router-dom"
import {LandingPage, CodeEditorPage, NotFound} from "./pages/page.ts"
import Docs from "./pages/Docs.tsx"

function App() {
 const { pathname } = useLocation()
 const isBack = useNavigationType() === 'POP'

 // A new page starts at the top. Going back keeps the browser's own position.
 useLayoutEffect(() => {
  if (!isBack) window.scrollTo(0, 0)
 }, [pathname, isBack])

 return (
  <>
   <div className="min-h-screen">
        <Routes>
            <Route path = "/" element = {<LandingPage />} />
             <Route path = "/docs" element = {<Docs />} />
             <Route path = "/docs/:slug" element = {<Docs />} />
            <Route path="/z-studio/code-editor" element = {<CodeEditorPage />}/>
            <Route path="*" element={<NotFound />}/>
        </Routes>
   </div>
  </>
 )

 
}

export default App
