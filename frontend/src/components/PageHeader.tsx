import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n/index.ts'
import { IconButton } from './IconButton.tsx'

interface Props {
  /** The page's `h1`. Leave out where the page draws its own. */
  title?: string
  /** Where "Back" goes when the person arrived from outside the app. Leave out for no button. */
  back?: string
  end?: ReactNode
}

export function PageHeader({ title, back, end }: Props) {
  const navigate = useNavigate()
  const { key } = useLocation()
  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-2 px-4">
      {back !== undefined && (
        // The first page of a visit has no page of the app behind it.
        <IconButton label={t.back} onClick={() => void (key === 'default' ? navigate(back) : navigate(-1))}>
          <ChevronLeft aria-hidden />
        </IconButton>
      )}
      {title && <h1 className="text-ref font-bold condensed-title">{title}</h1>}
      {end && <div className="ml-auto flex items-center gap-3">{end}</div>}
    </div>
  )
}
