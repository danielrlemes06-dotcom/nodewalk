import { useEffect, useId, useRef, useState } from 'react'

interface FileMenuProps {
  onExportJson: () => void
  onImportJson: () => void
  onCopyLink: () => void
  onExportPng: () => void
  exportJsonDisabled?: boolean
  importJsonDisabled?: boolean
  copyLinkDisabled?: boolean
  exportPngDisabled?: boolean
}

const ITEM_CLASS =
  'block w-full px-3 py-1.5 text-left text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent'

export function FileMenu({
  onExportJson,
  onImportJson,
  onCopyLink,
  onExportPng,
  exportJsonDisabled = false,
  importJsonDisabled = false,
  copyLinkDisabled = false,
  exportPngDisabled = false,
}: FileMenuProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const run = (action: () => void) => {
    setOpen(false)
    action()
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface-input)] px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)]"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        title="Ações de arquivo e compartilhamento"
      >
        Arquivo
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-3.5 w-3.5"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Arquivo"
          className="absolute right-0 z-30 mt-1 w-56 overflow-hidden rounded-md border border-[var(--border-strong)] bg-[var(--surface-panel)] py-1 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onExportJson)}
            disabled={exportJsonDisabled}
            className={ITEM_CLASS}
          >
            Exportar JSON
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onImportJson)}
            disabled={importJsonDisabled}
            className={ITEM_CLASS}
          >
            Importar JSON
          </button>
          <div className="my-1 border-t border-[var(--border-default)]" aria-hidden="true" />
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onCopyLink)}
            disabled={copyLinkDisabled}
            className={ITEM_CLASS}
          >
            Copiar link
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onExportPng)}
            disabled={exportPngDisabled}
            className={ITEM_CLASS}
          >
            Exportar PNG
          </button>
        </div>
      )}
    </div>
  )
}
