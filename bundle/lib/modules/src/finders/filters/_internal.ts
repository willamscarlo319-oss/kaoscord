export const NamespaceOnlyMark = Symbol('kaoscord.namespaceOnly')

export interface MaybeNamespaceOnly {
    [NamespaceOnlyMark]?: true
}
