// Forms: the browser's own checks, the API's `VALIDATION` answers and one send at a time.
import { useCallback, useRef, useState, type FormEvent } from 'react'
import { ApiError } from './api.ts'
import { t } from './i18n/index.ts'

export type Errors = Record<string, string>

/** A problem with one field found while sending, such as a photo that could not be uploaded. */
export class FieldError extends Error {
  readonly field: string

  constructor(field: string, message: string) {
    super(message)
    this.field = field
  }
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

/** What is wrong with a box, in words, or null. */
function problem(control: Control): string | null {
  const { validity, value } = control
  if (control.required && control.type !== 'checkbox' && control.type !== 'radio' && !value.trim()) {
    return t.fields.required
  }
  if (validity.valueMissing) return t.fields.required
  if (validity.typeMismatch) return control.type === 'email' ? t.fields.email : t.fields.invalid
  if (validity.tooShort || (control instanceof HTMLInputElement && value.length < control.minLength)) {
    return t.fields.tooShort((control as HTMLInputElement).minLength)
  }
  if (validity.rangeUnderflow) {
    const { min, type } = control as HTMLInputElement
    return type === 'date' ? t.fields.tooEarly : t.fields.tooLow(min)
  }
  if (validity.rangeOverflow) {
    const { max, type } = control as HTMLInputElement
    return type === 'date' ? t.fields.inFuture : t.fields.tooHigh(max)
  }
  if (validity.stepMismatch || validity.badInput) return t.fields.wholeNumber
  if (validity.patternMismatch) return control.title || t.fields.invalid
  return validity.valid ? null : t.fields.invalid
}

/** The API's word for what is wrong with a field. */
function said(code: string): string {
  const known = (t.fields.server as Record<string, string>)[code]
  return known ?? t.fields.invalid
}

const focusField = (form: HTMLFormElement, name: string) =>
  form.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`)?.focus()

export function useForm() {
  const [errors, setErrors] = useState<Errors>({})
  const [failure, setFailure] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  // State is too late to stop a second tap; this is not.
  const sending = useRef(false)

  const submit = useCallback(
    (send: (data: FormData) => Promise<void>) => (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const form = event.currentTarget
      if (sending.current) return

      const found: Errors = {}
      for (const control of form.querySelectorAll<Control>('input[name], select[name], textarea[name]')) {
        const wrong = control.willValidate ? problem(control) : null
        if (wrong) found[control.name] ??= wrong
      }
      setErrors(found)
      setFailure(null)
      const first = Object.keys(found)[0]
      if (first) return focusField(form, first)

      sending.current = true
      setBusy(true)
      void send(new FormData(form))
        .catch((error: unknown) => {
          if (error instanceof FieldError) {
            setErrors({ [error.field]: error.message })
            focusField(form, error.field)
            return
          }
          setFailure(error)
          if (!(error instanceof ApiError)) return
          const fields = Object.fromEntries(
            // A claim names the fields of its lost report under `lostReport`.
            Object.entries(error.fields).map(([name, code]) => [
              name === 'photoId' ? 'photo' : name.replace(/^lostReport\./, ''),
              said(code),
            ]),
          )
          if (error.code !== 'VALIDATION' && error.code !== 'REWARD_TOO_LOW') return
          setErrors(fields)
          const marked = [...form.querySelectorAll<Control>('[name]')].find((control) => fields[control.name])
          marked?.focus()
        })
        .finally(() => {
          sending.current = false
          setBusy(false)
        })
    },
    [],
  )

  return { errors, failure, busy, submit, setErrors }
}

/** A text box's value, trimmed, or undefined when empty. */
export function textOf(data: FormData, name: string): string | undefined {
  const value = data.get(name)
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** One thing done at a time, such as a confirmed action: a second tap while it runs is ignored. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<unknown>(null)
  const running = useRef(false)

  const run = useCallback(async (action: () => Promise<void>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setFailure(null)
    try {
      await action()
    } catch (error) {
      setFailure(error)
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [])

  const reset = useCallback(() => setFailure(null), [])

  return { busy, failure, run, reset }
}
