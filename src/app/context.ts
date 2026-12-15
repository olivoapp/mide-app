import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Membership } from '../cloud/api'

export interface AppState {
  session: Session
  membership: Membership
  memberships: Membership[]
  switchOrg: (orgId: string) => void
  reloadMemberships: () => Promise<void>
}

export const AppCtx = createContext<AppState | null>(null)

export function useApp(): AppState {
  const v = useContext(AppCtx)
  if (!v) throw new Error('useApp fuera de AppCtx')
  return v
}
