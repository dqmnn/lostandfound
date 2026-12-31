import { Camera } from 'lucide-react'
import { useId, useRef } from 'react'
import { t } from '../lib/i18n/index.ts'
import type { PhotoUpload } from '../lib/photoUpload.ts'
import { Button } from './Button.tsx'
import { buttonClass } from './buttonClass.ts'

interface Props {
  photo: PhotoUpload
  hint: string
  /** What went wrong when it was sent. */
  error?: string | undefined
  /** The photo the report already has. */
  current?: string | null
  required?: boolean
}

export function PhotoField({ photo, hint, error, current = null, required = false }: Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const shown = photo.url ?? current
  const problem = error ?? photo.problem
  return (
    <div>
      <p className="mb-1.5 font-semibold">{required ? t.photo.required : t.photo.label}</p>
      <p id={`${id}-hint`} className="mb-2 text-note text-soft">
        {hint}
      </p>
      {shown && <img src={shown} alt={t.photo.preview} className="mb-2.5 max-h-60 w-full rounded-md bg-wash object-contain" />}
      <label
        className={`${buttonClass({ variant: 'line' })} has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent`}
      >
        <Camera aria-hidden className="shrink-0" />
        {photo.working ? t.photo.working : shown ? t.photo.another : t.photo.choose}
        <input
          ref={input}
          type="file"
          name="photo"
          accept="image/*"
          className="sr-only"
          aria-describedby={`${id}-hint${problem ? ` ${id}-error` : ''}`}
          aria-invalid={problem ? true : undefined}
          onChange={(event) => {
            photo.pick(event.target.files?.[0])
            // So that the same file can be chosen again after removing it.
            event.target.value = ''
          }}
        />
      </label>
      {photo.url && (
        <Button
          variant="text"
          onClick={() => {
            // The button goes with the photo, so the focus goes to where another is chosen.
            input.current?.focus()
            photo.remove()
          }}
        >
          {t.photo.remove}
        </Button>
      )}
      {problem && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-note font-semibold text-red">
          {problem}
        </p>
      )}
    </div>
  )
}
