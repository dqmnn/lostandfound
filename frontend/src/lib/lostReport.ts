// What a lost report form holds, for the report page and the claim written in place.
import { textOf } from './form.ts'

export interface LostValues {
  title?: string
  campus?: string
  location?: string
  date?: string
  reward?: number | null
  description?: string | null
  details?: { contents: string; marks: string; lastSpot: string }
}

/** The body the API takes, without the category and photo. Empty optional boxes are sent empty. */
export function readLost(data: FormData) {
  const text = (name: string) => textOf(data, name) ?? ''
  return {
    title: text('title'),
    campus: text('campus'),
    location: text('location'),
    date: text('date'),
    reward: Number(text('reward')),
    description: text('description'),
    details: {
      contents: text('details.contents'),
      marks: text('details.marks'),
      lastSpot: text('details.lastSpot'),
    },
  }
}
