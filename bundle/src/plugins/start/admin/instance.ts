import { createAdminClient } from './api'
import type { AccountWatcher } from './account'
import type { AdminState } from './state'

export const client = createAdminClient()

export const instance: { state?: AdminState; watcher?: AccountWatcher } = {}
