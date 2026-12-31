import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { signInPath } from '../lib/next.ts'
import { useToken } from '../lib/session.ts'

/** Pages that need an account. A visitor signs in and comes back to the same address. */
export function RequireUser() {
  const token = useToken()
  const { pathname, search, hash } = useLocation()
  if (!token) return <Navigate to={signInPath(`${pathname}${search}${hash}`)} replace />
  // Another person means new pages, with nothing left in their boxes.
  return <Outlet key={token} />
}
