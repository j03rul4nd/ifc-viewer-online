// @vitest-environment jsdom
// A zipped model picked in the Open dialog goes in as the IFC inside it.
import { describe, expect, it, vi } from 'vitest'
import { act, createElement, type ChangeEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { zipSync, strToU8 } from 'fflate'
import { readFileSync } from 'fs'
import { expandArchives } from '../lib/loading/expand-drop'

const prepare = vi.hoisted(() => vi.fn())
vi.mock('./useIfcValidation', () => ({ useIfcValidation: () => ({ prepare, abort: vi.fn() }) }))
vi.mock('react-i18next', async (original) => ({ ...await original<object>(), useTranslation: () => ({ t: (k: string) => k }) }))
import { useIfcUploadFlow } from './useIfcUploadFlow'

type Flow = Parameters<typeof useIfcUploadFlow>[0]
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function mount(props: Flow): { current: ReturnType<typeof useIfcUploadFlow> } {
  const result = {} as { current: ReturnType<typeof useIfcUploadFlow> }
  const Host = () => { result.current = useIfcUploadFlow(props); return null }
  act(() => createRoot(document.createElement('div')).render(createElement(Host)))
  return result
}
const pick = (files: File[]) => ({ target: { files, value: '' } }) as unknown as ChangeEvent<HTMLInputElement>
const names = () => JSON.stringify(prepare.mock.calls.flat(3).map((x: unknown) => (x as { file?: File })?.file?.name ?? (x as File)?.name))

describe('files picked in the Open dialog', () => {
  it('opens an .ifczip into its IFC, and hands nothing foreign to the host', async () => {
    prepare.mockClear()
    const onNonIfcFiles = vi.fn()
    const zip = new File([zipSync({ 'hall.ifc': strToU8('ISO-10303-21;') })], 'hall.ifczip')
    const result = mount({ onClose: vi.fn(), onSubmitted: undefined, onNonIfcFiles, expandFiles: async (f: File[]) => (await expandArchives(f)).files })
    act(() => result.current.onFileInputChange(pick([zip])))
    await vi.waitFor(() => expect(prepare).toHaveBeenCalled())
    expect(names()).toContain('hall.ifc"')
    expect(onNonIfcFiles).not.toHaveBeenCalled()
  })
  it('takes a plain .ifc without asking for the archive reader', () => {
    prepare.mockClear()
    const expandFiles = vi.fn()
    const result = mount({ onClose: vi.fn(), onSubmitted: undefined, expandFiles })
    act(() => result.current.onFileInputChange(pick([new File(['x'], 'a.ifc')])))
    expect(expandFiles).not.toHaveBeenCalled()
    expect(names()).toContain('a.ifc')
  })
  it('the app gives the dialog the same reader a drop uses', () => {
    expect(readFileSync('src/App.tsx', 'utf8')).toContain('expandFiles={expandFiles}')
  })
})
