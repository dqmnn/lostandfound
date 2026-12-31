import { ChevronLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n/index.ts'
import { IconButton } from './IconButton.tsx'

/** `to` is where it goes when the person arrived from outside the app. */
export function BackButton({ to, floating = false }: { to: string; floating?: boolean }) {
  const navigate = useNavigate()
  const { key } = useLocation()
  return (
    // The first page of a visit has no page of the app behind it.
    <IconButton label={t.back} floating={floating} onClick={() => void (key === 'default' ? navigate(to) : navigate(-1))}>
      <ChevronLeft aria-hidden />
    </IconButton>
  )
}
