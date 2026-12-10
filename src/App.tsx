function App() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-6">
      <div className="max-w-2xl text-center space-y-4">
        <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">
          Visualizador de algoritmos de grafos
        </p>
        <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">Nodewalk</h1>
        <p className="text-slate-400 text-lg">
          Explore BFS, DFS, Dijkstra, Prim, Kruskal e teste de planaridade de forma interativa.
        </p>
      </div>
    </main>
  )
}

export default App
