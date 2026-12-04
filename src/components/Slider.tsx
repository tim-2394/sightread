import * as RadixSlider from '@radix-ui/react-slider'
import clsx from 'clsx'

export interface SliderProps extends RadixSlider.SliderProps {
  /** Accessible name of the thumb, e.g. "Tempo". Screen readers announce it with the value. */
  thumbLabel?: string
  /** Spoken value, e.g. "120 BPM". Without it, screen readers read the bare number. */
  valueText?: string
}

export function Slider({
  thumbLabel,
  valueText,
  orientation = 'horizontal',
  ...props
}: SliderProps) {
  const isHorizontal = orientation === 'horizontal'

  return (
    <RadixSlider.Root
      {...props}
      orientation={orientation}
      className={clsx(
        props.className,
        'relative flex h-full w-full cursor-pointer items-center data-disabled:cursor-not-allowed',
        isHorizontal ? 'flex-row' : 'flex-col',
      )}
    >
      <RadixSlider.Track
        className={clsx(
          'relative flex items-center overflow-hidden rounded-md bg-gray-300 data-disabled:bg-gray-200',
          isHorizontal ? 'h-2 w-full flex-row' : 'h-full w-2 flex-col',
        )}
      >
        <RadixSlider.Range
          className={clsx(
            'bg-purple-primary absolute flex data-disabled:bg-gray-400',
            isHorizontal ? 'h-full' : 'w-2',
          )}
        />
      </RadixSlider.Track>
      <RadixSlider.Thumb
        aria-label={thumbLabel}
        aria-valuetext={valueText}
        className="bg-purple-hover hover:bg-purple-light focus-visible:ring-purple-primary flex h-3 w-3 rounded-full transition hover:scale-125 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 data-disabled:opacity-50"
      />
    </RadixSlider.Root>
  )
}
