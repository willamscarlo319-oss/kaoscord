import { distRootPath, storageRootPath } from './_internal/constants'

export const pluginStorageDirFor = (id: string) => `${storageRootPath}/${id}`

export const pluginDistDirFor = (id: string) => `${distRootPath}/${id}`
