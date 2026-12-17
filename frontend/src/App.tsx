export function App() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-amber-400 focus:px-3 focus:py-2 focus:text-slate-950"
      >
        Skip to content
      </a>
      <header className="border-b border-slate-800 px-4 py-3">
        <h1 className="text-lg font-semibold tracking-tight">
          Pinmark <span className="font-normal text-slate-400">· 3D review notes</span>
        </h1>
      </header>
      <main id="main" tabIndex={-1} className="flex flex-1 flex-col lg:flex-row">
        <section aria-label="3D viewer" className="min-h-80 flex-1 bg-slate-900" />
        <aside aria-label="Annotations" className="border-slate-800 lg:w-96 lg:border-l" />
      </main>
    </div>
  );
}
