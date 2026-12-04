import { Canvas } from '@/components'
import {
  drawFClef,
  drawGClef,
  drawLedgerLines,
  drawMusicNote,
  drawStaffConnectingLine,
  drawStaffLines,
  drawSymbol,
  getNoteY,
  STAFF_FIVE_LINES_HEIGHT,
  STAFF_SPACE,
} from '@/features/drawing'
import { getCanvasThemeColor } from '@/features/theme/colors'
import { glyphs } from '@/features/theory'
import { Clef } from '@/types'
import { useEffect } from 'react'
import { NoteQuestion, RhythmSymbol } from './lessons'

export type StaffItem =
  | { type: 'note'; note: NoteQuestion; label?: string; color?: string }
  | { type: 'rhythm'; symbol: RhythmSymbol; label?: string; color?: string }

type StaffProps = {
  /** null draws a bare staff (used for rhythm). */
  clef: Clef | null
  items: StaffItem[]
  height?: number
}

const START_X = 12
const FIRST_ITEM_X = 140
const LABEL_FONT = 'bold 15px Arial'

/** A static staff drawn on a canvas: used for lesson demos and quiz questions. */
export function Staff({ clef, items, height = 240 }: StaffProps) {
  useEffect(() => {
    // Make sure the music font is loaded before the canvas needs it.
    document.fonts?.load(`${STAFF_FIVE_LINES_HEIGHT}px Leland`).catch(() => {})
  }, [])

  return (
    <div className="relative w-full" style={{ height }}>
      <Canvas
        render={(ctx: CanvasRenderingContext2D, size: { width: number; height: number }) =>
          renderStaff(ctx, size, clef, items)
        }
      />
    </div>
  )
}

function renderStaff(
  ctx: CanvasRenderingContext2D,
  { width, height }: { width: number; height: number },
  clef: Clef | null,
  items: StaffItem[],
) {
  ctx.clearRect(0, 0, width, height)
  const staffTopY = Math.round(height / 2 - STAFF_FIVE_LINES_HEIGHT / 2) - 6
  const inkColor = getCanvasThemeColor(ctx.canvas, '--canvas-ink', 'black')
  const mutedInkColor = getCanvasThemeColor(ctx.canvas, '--canvas-muted-ink', '#444')
  ctx.fillStyle = inkColor
  ctx.strokeStyle = inkColor

  drawStaffLines(ctx, START_X, staffTopY, width - START_X)
  drawStaffConnectingLine(ctx, START_X, staffTopY - 1, staffTopY + STAFF_FIVE_LINES_HEIGHT + 1)
  if (clef === 'treble') {
    drawGClef(ctx, START_X + STAFF_SPACE, staffTopY)
  } else if (clef === 'bass') {
    drawFClef(ctx, START_X + STAFF_SPACE, staffTopY)
  }
  const firstItemX = clef ? FIRST_ITEM_X : START_X + 30

  const count = items.length
  const available = width - firstItemX - 30
  const spacing = count <= 1 ? 0 : Math.min(90, available / (count - 1))
  items.forEach((item, i) => {
    const x = count === 1 ? firstItemX + available / 2 : firstItemX + i * spacing
    const color = item.color === 'black' ? inkColor : (item.color ?? inkColor)
    if (item.type === 'note') {
      if (clef) drawNote(ctx, clef, staffTopY, x, item.note, color)
    } else {
      drawRhythm(ctx, staffTopY, x, item.symbol, color)
    }
    if (item.label) {
      ctx.save()
      ctx.font = LABEL_FONT
      ctx.fillStyle = color === inkColor ? mutedInkColor : color
      ctx.textAlign = 'center'
      ctx.fillText(item.label, x + 2, height - 12)
      ctx.restore()
    }
  })
}

function drawNote(
  ctx: CanvasRenderingContext2D,
  clef: Clef,
  staffTopY: number,
  x: number,
  note: NoteQuestion,
  color: string,
) {
  const y = getNoteY(note.midi, clef, staffTopY, note.keySig)
  drawLedgerLines(ctx, x - 13, 33, staffTopY, note.midi, clef, note.keySig)
  drawMusicNote(ctx, x, y, color)
  if (note.accidental) {
    const glyph = note.accidental === 'sharp' ? glyphs.accidentalSharp : glyphs.accidentalFlat
    drawSymbol(ctx, glyph, x - 32, y, STAFF_FIVE_LINES_HEIGHT, color)
  }
}

// Rhythm symbols sit on the middle line of the staff.
function drawRhythm(
  ctx: CanvasRenderingContext2D,
  staffTopY: number,
  x: number,
  symbol: RhythmSymbol,
  color: string,
) {
  const size = STAFF_FIVE_LINES_HEIGHT
  const midY = staffTopY + STAFF_SPACE * 2 // middle line
  const headLeft = x - STAFF_SPACE / 2
  const stemLen = STAFF_SPACE * 3.5
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  switch (symbol) {
    case 'whole':
      drawSymbol(ctx, glyphs.noteheadWhole, headLeft, midY, size, color)
      break
    case 'half':
    case 'quarter':
    case 'eighth': {
      const head = symbol === 'half' ? glyphs.noteheadHalf : glyphs.noteheadBlack
      drawSymbol(ctx, head, headLeft, midY, size, color)
      // Stem down on the left edge of the head (note is on the middle line).
      const stemX = headLeft + 1
      ctx.beginPath()
      ctx.moveTo(stemX, midY + 1)
      ctx.lineTo(stemX, midY + stemLen)
      ctx.stroke()
      if (symbol === 'eighth') {
        drawSymbol(ctx, glyphs.flag8thDown, stemX - 1, midY + stemLen, size, color)
      }
      break
    }
    case 'restWhole':
      // Hangs below the fourth line.
      drawSymbol(ctx, glyphs.restWhole, x - 8, staffTopY + STAFF_SPACE, size, color)
      break
    case 'restHalf':
      // Sits on top of the middle line.
      drawSymbol(ctx, glyphs.restHalf, x - 8, midY, size, color)
      break
    case 'restQuarter':
      drawSymbol(ctx, glyphs.restQuarter, x - 6, midY, size, color)
      break
    case 'rest8th':
      drawSymbol(ctx, glyphs.rest8th, x - 6, midY, size, color)
      break
  }
  ctx.restore()
}
