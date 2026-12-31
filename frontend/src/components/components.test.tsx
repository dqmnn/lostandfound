// Tried with the content later stages have: forms, desk queues and the money ledger.
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api.ts'
import { t } from '../lib/i18n/index.ts'
import { Button } from './Button.tsx'
import { DataList } from './DataList.tsx'
import { Dialog } from './Dialog.tsx'
import { Checkbox, Field } from './Field.tsx'
import { ItemCard } from './ItemCard.tsx'
import { EmptyState, ErrorState, Loading } from './States.tsx'
import { Timeline } from './Timeline.tsx'

describe('Button', () => {
  it('cannot be pressed twice while busy, and keeps the focus', async () => {
    const send = vi.fn()
    render(
      <form onSubmit={send}>
        <Button type="submit" busy>
          Send claim
        </Button>
      </form>,
    )
    const button = screen.getByRole('button', { name: 'Send claim' })

    await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    await userEvent.click(button)

    expect(send).not.toHaveBeenCalled()
    expect(button).toHaveFocus()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })
})

describe('Field', () => {
  it('ties the label, hint and error to the control', () => {
    render(
      <Field label="Marks or damage" hint="Only the owner would know" error="Say what marks it has">
        {(control) => <textarea {...control} />}
      </Field>,
    )

    const box = screen.getByRole('textbox', { name: 'Marks or damage' })
    expect(box).toHaveAttribute('aria-invalid', 'true')
    expect(box).toHaveAccessibleDescription('Only the owner would know Say what marks it has')
  })

  it('toggles a checkbox from its words', async () => {
    render(<Checkbox label="Ask for the fee to be waived" hint="Staff will ask why" />)

    await userEvent.click(screen.getByText('Ask for the fee to be waived'))

    expect(screen.getByRole('checkbox')).toBeChecked()
    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription('Staff will ask why')
  })
})

function Refund({ busy, onConfirm }: { busy?: boolean; onConfirm: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Refund</Button>
      <Dialog
        open={open}
        title="Refund KES 500?"
        confirmLabel="Refund the owner"
        cancelLabel="Keep the payment"
        onConfirm={onConfirm}
        onClose={() => setOpen(false)}
        busy={busy ?? false}
        danger
      >
        This cannot be undone.
      </Dialog>
    </>
  )
}

/** What the browser does on Escape. */
const escape = () => act(() => void screen.getByRole('dialog').dispatchEvent(new Event('cancel', { cancelable: true })))

describe('Dialog', () => {
  it('starts on the safe choice, and gives the focus back when closed', async () => {
    const confirm = vi.fn()
    render(<Refund onConfirm={confirm} />)

    await userEvent.click(screen.getByRole('button', { name: 'Refund' }))
    expect(screen.getByRole('dialog', { name: 'Refund KES 500?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Keep the payment' })).toHaveFocus()

    escape()

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refund' })).toHaveFocus()
    expect(confirm).not.toHaveBeenCalled()
  })

  it('cannot be left while the action is running', async () => {
    render(<Refund busy onConfirm={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Refund' }))

    escape()

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Keep the payment' })).toBeDisabled()
  })
})

describe('DataList', () => {
  it('holds a desk queue and a ledger, with an action on a row', async () => {
    const compare = vi.fn()
    render(
      <DataList
        label="Claims to decide"
        rows={[
          {
            key: 'a',
            reference: 'LF-0427',
            title: 'Black laptop bag',
            detail: '2 claims, oldest 5 hours ago',
            action: (
              <Button variant="text" onClick={compare}>
                Compare
              </Button>
            ),
          },
          { key: 'b', reference: '500', title: 'KES held safely', detail: 'Demo payment, no real money' },
        ]}
      />,
    )
    const [queued, held] = within(screen.getByRole('list', { name: 'Claims to decide' })).getAllByRole('listitem')

    await userEvent.click(within(queued!).getByRole('button', { name: 'Compare' }))

    expect(compare).toHaveBeenCalledOnce()
    expect(within(held!).queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Timeline', () => {
  it('marks where things stand, in words as well as looks', () => {
    render(
      <Timeline
        steps={[
          { label: 'Claim approved', state: 'done' },
          { label: 'Payment', detail: 'Due by Friday, 9:40', state: 'current' },
        ]}
      />,
    )

    const current = screen.getAllByRole('listitem')[1]!
    expect(current).toHaveAttribute('aria-current', 'step')
    expect(current).toHaveTextContent(`${t.item.now}: Payment`)
  })
})

describe('the states of a list', () => {
  it('announces loading', () => {
    render(<Loading />)

    expect(screen.getByRole('status')).toHaveTextContent(t.loading)
  })

  it('says what to do about an error, with the tries left for a wrong code', async () => {
    const retry = vi.fn()
    render(<ErrorState error={new ApiError(400, 'WRONG_CODE', { triesLeft: '1' })} onRetry={retry} />)

    await userEvent.click(screen.getByRole('button', { name: t.retry }))

    expect(screen.getByRole('alert')).toHaveTextContent(t.errors.WRONG_CODE(1))
    expect(retry).toHaveBeenCalledOnce()
  })

  it('says what to do first when empty', () => {
    render(<EmptyState title="No claims to decide" hint="Check in what has been handed in." />)

    expect(screen.getByRole('heading', { name: 'No claims to decide' })).toBeInTheDocument()
  })
})

describe('ItemCard', () => {
  const card = (category: 'other' | 'id_card', photo: string | null) =>
    render(
      <MemoryRouter>
        <ItemCard to="/items/LF-0427" photo={photo} category={category} title="Black bag" place="Cafeteria" date="today" reward="KES 150 reward" />
      </MemoryRouter>,
    )

  it('is one link named after the item, with the rest as its description', () => {
    card('other', null)

    const link = screen.getByRole('link', { name: 'Black bag' })
    expect(link).toHaveAccessibleDescription('Cafeteria, todayKES 150 reward')
    expect(link).toHaveTextContent(t.item.noPhoto)
  })

  it('never shows the photo of an ID card, even if it is given one', () => {
    const { container } = card('id_card', '/api/photos/1')

    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByRole('link')).toHaveTextContent(t.item.photoPrivate)
  })

  it('shows the placeholder when a photo cannot be loaded', () => {
    const { container } = card('other', '/api/photos/1')

    fireEvent.error(container.querySelector('img')!)

    expect(screen.getByRole('link')).toHaveTextContent(t.item.noPhoto)
  })
})
