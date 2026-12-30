export const ServerArchContent = () => (
  <div className="prose prose-invert max-w-none">
    <h1 className="text-4xl font-bold text-white mb-6">Server Architecture</h1>
    <div className="bg-gray-900 p-6 rounded-lg border border-gray-800 mb-6">
      <h3 className="text-xl font-semibold text-white mb-4">Overview</h3>
      <p className="text-gray-300 mb-4">
        The editor uses the server for every language except Z--, which runs in your browser. The server passes
        programs in those languages to Judge0. It can also compile and run Z-- for other clients, with a limit of 10 seconds,
        512 MB of memory and 1 MB of output.
      </p>
      <img src="/server-structure.svg" alt="/api/zlang/compile goes to the Z-- controller, which runs the compiler to get LLVM IR and runs that with lli. /api/judge0/compile goes to the Judge0 controller, which calls the Judge0 API." />
    </div>
    <div className="bg-gray-900 p-6 rounded-lg border border-gray-800 mb-6">
      <h3 className="text-xl font-semibold text-white mb-4">Key Components</h3>
      <ul className="text-gray-300 space-y-2">
        <li>• <strong>API Routes</strong>: <code>/api/judge0/compile</code> for other languages, and <code>/api/zlang/compile</code> for Z--.</li>
        <li>• <strong>Z-- Compiler</strong>: Turns Z-- into LLVM IR and runs it with lli.</li>
        <li>• <strong>Judge0 API</strong>: Compiles and runs the other languages.</li>
      </ul>
    </div>
  </div>
);