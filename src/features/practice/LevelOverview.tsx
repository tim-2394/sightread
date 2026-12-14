import clsx from 'clsx'

export type OverviewItem = { id: string; title: string }

type LevelOverviewProps = {
  ariaLabel: string
  itemLabel: string
  items: readonly OverviewItem[]
  activeId: string
  passedIds: readonly string[]
  onSelect: (id: string) => void
  disabled?: boolean
}

/** A compact, accessible overview for choosing and tracking practice levels. */
export function LevelOverview({
  ariaLabel,
  itemLabel,
  items,
  activeId,
  passedIds,
  onSelect,
  disabled = false,
}: LevelOverviewProps) {
  const passed = new Set(passedIds)
  const doneCount = items.filter((item) => passed.has(item.id)).length
  const activeItem = items.find((item) => item.id === activeId)
  const list = (
    <ol className="flex flex-col gap-1">
      {items.map((item, index) => {
        const isActive = item.id === activeId
        const isPassed = passed.has(item.id)

        return (
          <li key={item.id}>
            <button
              type="button"
              aria-current={isActive ? 'step' : undefined}
              disabled={disabled}
              onClick={(event) => {
                onSelect(item.id)
                const details = event.currentTarget.closest('details')
                if (details) details.open = false
              }}
              className={clsx(
                'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-50',
                isActive ? 'bg-violet-600 text-white' : 'bg-white hover:bg-violet-50',
              )}
            >
              <span
                className={clsx(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                  isPassed ? 'bg-green-500 text-white' : isActive ? 'bg-white/25' : 'bg-gray-200',
                )}
              >
                {isPassed ? '✓' : index + 1}
              </span>
              {item.title}
            </button>
          </li>
        )
      })}
    </ol>
  )

  return (
    <>
      <nav aria-label={ariaLabel} className="hidden md:block">
        <p className="mb-4 text-sm text-gray-600">
          {doneCount} of {items.length} {itemLabel} done
        </p>
        {list}
      </nav>
      <details className="rounded-lg border border-gray-200 bg-white p-3 md:hidden">
        <summary className="cursor-pointer text-sm font-medium text-gray-700">
          {activeItem?.title ?? `Choose ${itemLabel}`} · {doneCount} of {items.length} done
        </summary>
        <nav aria-label={ariaLabel} className="mt-3">
          {list}
        </nav>
      </details>
    </>
  )
}
