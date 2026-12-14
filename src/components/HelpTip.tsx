import { Info } from '@/icons'
import { ReactNode, useEffect, useRef, useState } from 'react'
import { Button, TooltipTrigger } from 'react-aria-components'
import { Tooltip } from './Tooltip'

/**
 * A small info button that explains a control or term. Hover and keyboard focus open it through
 * React Aria. Touch has no hover, so a tap toggles it, and a tap anywhere else closes it.
 *
 * Keep it beside a label, never inside a <label>: otherwise the button's name becomes part of
 * the control's accessible name and clicking the tip can toggle a checkbox.
 *
 * shouldCloseOnPress={false} matters: React Aria closes a tip on pointer down, which would undo the
 * tap that opens it.
 */
export function HelpTip({ term, children }: { term: string; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const wrapper = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const closeOnOutsideTap = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideTap)
    return () => document.removeEventListener('pointerdown', closeOnOutsideTap)
  }, [isOpen])

  return (
    <span ref={wrapper} className="inline-flex">
      <TooltipTrigger
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        delay={300}
        shouldCloseOnPress={false}
      >
        <Button
          aria-label={`What is ${term}?`}
          onPress={(event) => {
            if (event.pointerType === 'touch') setIsOpen((open) => !open)
          }}
          className="rounded-full p-1 text-gray-500 transition hover:text-violet-600 focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:outline-hidden"
        >
          <Info size={14} aria-hidden="true" />
        </Button>
        <Tooltip className="max-w-xs font-normal whitespace-normal">{children}</Tooltip>
      </TooltipTrigger>
    </span>
  )
}
