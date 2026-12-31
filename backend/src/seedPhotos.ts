// The demo's photos: free stock, with their sources in docs/photo-credits.md.
import { readFileSync } from 'node:fs'

export type SeedPicture =
  | 'laptop-charger'
  | 'id-card'
  | 'water-bottle'
  | 'sweater'
  | 'hoodie'
  | 'sports-bag'
  | 'phone'
  | 'notes-folder'
  | 'wallet'
  | 'folding-umbrella'
  | 'earbuds'
  | 'backpack'
  | 'flash-drive'
  | 'textbook'
  | 'earphones'
  | 'scarf'
  | 'reading-glasses'
  | 'cracked-tablet'

export const seedPhoto = (name: SeedPicture): Buffer =>
  readFileSync(new URL(`./seed-photos/${name}.webp`, import.meta.url))
