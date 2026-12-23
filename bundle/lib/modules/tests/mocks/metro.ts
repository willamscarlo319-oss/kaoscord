export const mExports = new Map<number, unknown>()

export const getModuleDependencies = () => undefined
export const getInitializedModuleExports = (id: number) => mExports.get(id)
export const isModuleInitialized = (id: number) => (mExports.has(id) ? 1 : 0)
export const isModuleExportBad = (exp: unknown) => exp == null

export const mInitialized = new Set<number>()

export const metroRequire = () => {}
