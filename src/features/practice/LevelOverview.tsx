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

  return (
    <nav aria-label={ariaLabel}>
      <p className="mb-4 text-sm text-gray-600">
        {doneCount} of {items.length} {itemLabel} done
      </p>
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
                onClick={() => onSelect(item.id)}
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
    </nav>
  )
}
