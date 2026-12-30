export const EditorFeaturesContent = () => (
  <div className="prose prose-invert max-w-none">
    <h1 className="text-4xl font-bold text-white mb-6">Editor Features</h1>
    <div className="bg-gray-900 p-6 rounded-lg border border-gray-800 mb-6">
      <h3 className="text-xl font-semibold text-white mb-4">Key Features</h3>
      <ul className="text-gray-300 space-y-2">
        <li>• Z-- programs run in your browser, with live output and a Stop button</li>
        <li>• Multi-file support for complex projects</li>
        <li>• Syntax highlighting for Z-- and other languages</li>
        <li>• Standard Input box for what the program reads. Z-- programs can also ask for input while they run</li>
        <li>• Compiler panel with the tokens, syntax tree, LLVM IR, C and WebAssembly of a Z-- program. Click a line to see where it came from</li>
      </ul>
    </div>
  </div>
);