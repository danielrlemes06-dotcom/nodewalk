import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

const THEME_STORAGE_KEY = 'nodewalk-theme'

/** Captura erros de renderização e mostra uma tela amigável em vez de uma página em branco. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Nodewalk: erro de renderização', error, info.componentStack)
  }

  private handleReload = (): void => {
    window.location.reload()
  }

  /** Remove o tema salvo e o grafo do link (#g=...), que pode ser a causa do erro, e recarrega. */
  private handleReset = (): void => {
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY)
    } catch {
      // localStorage pode estar bloqueado; seguimos mesmo assim.
    }
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    window.location.reload()
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children

    return (
      <div
        role="alert"
        className="flex h-screen flex-col items-center justify-center gap-4 bg-slate-950 px-6 text-center text-slate-100"
      >
        <h1 className="text-2xl font-semibold">Algo deu errado no Nodewalk</h1>
        <p className="max-w-md text-sm text-slate-400">
          Ocorreu um erro inesperado e a tela não pôde ser exibida. Tente recarregar a página. Se o
          problema continuar, limpe os dados salvos e tente de novo.
        </p>
        <pre className="max-w-xl overflow-auto rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-left text-xs text-slate-300">
          {this.state.error.message}
        </pre>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={this.handleReload}
            className="rounded-md bg-cyan-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-cyan-400"
          >
            Recarregar
          </button>
          <button
            type="button"
            onClick={this.handleReset}
            className="rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            Limpar dados salvos
          </button>
        </div>
      </div>
    )
  }
}