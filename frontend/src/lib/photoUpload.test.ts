import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { meta } from '../test/app.tsx'
import { usePhotoUpload } from './photoUpload.ts'

// jsdom cannot read or draw pictures, so a picture is a stand-in named after its file, and it is
// ready only when the test says so.
const waiting = new Map<string, () => void>()
let drawn = ''

beforeEach(() => {
  waiting.clear()
  vi.stubGlobal('createImageBitmap', (file: File) =>
    new Promise((resolve) => {
      waiting.set(file.name, () => resolve({ width: 10, height: 10, name: file.name, close: () => {} }))
    }),
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect: () => {},
    drawImage: (picture: { name: string }) => void (drawn = picture.name),
  } as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(new File(['x'], drawn)))
  URL.createObjectURL = (blob) => `blob:${(blob as File).name}`
  URL.revokeObjectURL = () => {}
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const file = (name: string) => new File(['x'], name)

it('shows the photo chosen last, even if an earlier one is ready after it', async () => {
  const { result } = renderHook(() => usePhotoUpload(meta.limits))
  act(() => result.current.pick(file('first')))
  act(() => result.current.pick(file('second')))

  act(() => waiting.get('second')!())
  await waitFor(() => expect(result.current.url).toBe('blob:second'))
  await act(() => Promise.resolve(waiting.get('first')!()))
  expect(result.current.url).toBe('blob:second')
  expect(result.current.working).toBe(false)
})

it('stays without a photo when it is removed before it is ready', async () => {
  const { result } = renderHook(() => usePhotoUpload(meta.limits))
  act(() => result.current.pick(file('first')))
  act(() => result.current.remove())

  await act(() => Promise.resolve(waiting.get('first')!()))
  expect(result.current.url).toBeNull()
  expect(result.current.working).toBe(false)
  expect(await result.current.upload()).toBeUndefined()
})
