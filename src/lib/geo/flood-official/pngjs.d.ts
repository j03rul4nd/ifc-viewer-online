// Test-only typing for the pngjs fixtures decoder (no @types package installed).
declare module 'pngjs' {
  export const PNG: {
    sync: { read(buf: Uint8Array): { data: Uint8Array; width: number; height: number } }
  }
}
