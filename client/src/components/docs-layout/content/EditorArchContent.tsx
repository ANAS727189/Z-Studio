export const EditorArchContent = () => (
  <div className="prose prose-invert max-w-none">
    <h1 className="text-4xl font-bold text-white mb-6">Editor Architecture</h1>
    <div className="bg-gray-900 p-6 rounded-lg border border-gray-800 mb-6">
      <h3 className="text-xl font-semibold text-white mb-4">Where Programs Run</h3>
      <ul className="text-gray-300 space-y-2">
        <li>• <strong>Z--</strong>: editor → compiler → WebAssembly. All of it happens in your browser, and your code is not sent anywhere.</li>
        <li>• <strong>Other languages</strong>: editor → server → Judge0, which runs the program and sends back the output.</li>
      </ul>
    </div>
    <div className="bg-gray-900 p-6 rounded-lg border border-gray-800 mb-6">
      <h3 className="text-xl font-semibold text-white mb-4">Running Z--</h3>
      <ul className="text-gray-300 space-y-2">
        <li>• The program runs in a web worker, so a long one does not freeze the page.</li>
        <li>• Output shows up while the program runs. After 1 MB the rest is cut.</li>
        <li>• Stop ends a program at once. One that is still going after 60 seconds is stopped for you.</li>
        <li>• <code className="bg-gray-800 px-2 py-1 rounded">input()</code> reads the Standard Input box first. When there is nothing left in it, the program waits: type a line at the end of the output and press Enter.</li>
        <li>• <strong>End input</strong>, or Ctrl+D, tells the program that nothing more will come. Waiting does not count towards the 60 seconds.</li>
        <li>• Behind the scenes the program runs again from the start with every line you type, and only its new output is shown. After a long calculation, each line therefore takes as long as that calculation.</li>
      </ul>
    </div>
    <div className="bg-gray-900 p-6 rounded-lg border border-gray-800 mb-6">
      <h3 className="text-xl font-semibold text-white mb-4">Judge0 Integration</h3>
      <p className="text-gray-300 mb-4">
        For the languages below, the server passes your code and the text in the Standard Input box to the Judge0 API. These
        programs can't ask for more input while they run.
      </p>
      <div className="bg-gray-800 p-4 rounded-lg">
        <h4 className="text-white font-semibold mb-2">Supported Languages</h4>
        <div className="flex flex-wrap gap-2">
          {['C++', 'Java', 'Python', 'JavaScript', 'C', 'Go', 'Rust'].map(lang => (
            <span key={lang} className="bg-purple-600 text-white px-2 py-1 rounded text-sm">{lang}</span>
          ))}
        </div>
      </div>
    </div>
  </div>
);