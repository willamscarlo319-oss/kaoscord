import type * as NodeBuffer from 'buffer'

declare global {
    var Buffer: typeof NodeBuffer.Buffer
}
