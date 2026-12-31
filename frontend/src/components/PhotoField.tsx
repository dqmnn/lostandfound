import { Camera } from 'lucide-react'
import { useId, useRef } from 'react'
import { t } from '../lib/i18n/index.ts'
import type { PhotoUpload } from '../lib/photoUpload.ts'
import { Button } from './Button.tsx'

interface Props {
  photo: PhotoUpload
  hint: string
  /** What went wrong when it was sent. */
  error?: string | undefined
  /** The photo the report already has. */
  current?: string | null
  required?: boolean
}

/** A large 4:3 area that opens the picker, and shows what was chosen. */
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
      <label
        className={`press relative flex aspect-4/3 w-full cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-lg bg-card text-center font-semibold shadow-card has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
          shown ? '' : `border border-dashed p-4 hover:bg-wash ${problem ? 'border-red' : 'border-field'}`
        }`}
      >
        {shown && <img src={shown} alt={t.photo.preview} className="absolute inset-0 size-full object-cover" />}
        {photo.working ? (
          <span className="relative rounded-md bg-card px-3 py-2">{t.photo.working}</span>
        ) : (
          !shown && (
            <>
              <Camera aria-hidden className="size-10 text-soft" strokeWidth={1.5} />
              {t.photo.choose}
            </>
          )
        )}
        <input
          ref={input}
          type="file"
          name="photo"
          accept="image/*"
          className="sr-only"
          aria-label={t.photo.choose}
          aria-describedby={`${id}-hint${problem ? ` ${id}-error` : ''}`}
          aria-invalid={problem ? true : undefined}
          onChange={(event) => {
            photo.pick(event.target.files?.[0])
            // So that the same file can be chosen again after removing it.
            event.target.value = ''
          }}
        />
      </label>
      {shown && (
        <div className="mt-1 flex flex-wrap justify-between gap-x-4">
          <Button variant="text" onClick={() => input.current?.click()}>
            {t.photo.another}
          </Button>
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
        </div>
      )}
      {problem && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-note font-semibold text-red">
          {problem}
        </p>
      )}
    </div>
  )
}
