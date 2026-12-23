import { afterEach, describe, expect, it } from 'vitest'
import { findCovers } from './screen-covers'

/** Give an element a rectangle: the test page has no layout. */
function at(el: HTMLElement, x: number, y: number, w: number, h: number): HTMLElement {
  el.getBoundingClientRect = () => ({ left: x, top: y, right: x + w, bottom: y + h, width: w, height: h, x, y, toJSON() {} }) as DOMRect
  return el
}
const div = (parent: Element, style = '') => {
  const d = document.createElement('div')
  d.style.cssText = style
  parent.append(d)
  return d
}
afterEach(() => { document.body.replaceChildren() })

describe('findCovers', () => {
  it('finds the panels over the view, in the view\'s own pixels', () => {
    const main = at(div(document.body), 300, 50, 1000, 600)
    const canvas = document.createElement('canvas')
    main.append(canvas)
    at(canvas, 300, 50, 1000, 600)
    at(div(document.body, 'background-color: rgb(255, 255, 255)'), 0, 50, 300, 600) // the sidebar: beside it
    const panel = at(div(main, 'background-color: rgb(255, 255, 255)'), 1000, 100, 300, 400)
    at(div(panel, 'background-color: rgb(0, 0, 0)'), 1010, 110, 50, 20) // inside the panel: nothing new
    // A clear layer over everything holds one button.
    const layer = at(div(main, 'background-color: rgba(0, 0, 0, 0)'), 300, 50, 1000, 600)
    at(div(layer, 'background-color: rgba(255, 255, 255, 0.8)'), 310, 60, 40, 30)
    expect(findCovers(canvas)).toEqual([[700, 50, 1000, 450], [10, 10, 50, 40]])
  })

  it('does not count what cannot be seen, nor a layer over the whole view', () => {
    const canvas = document.createElement('canvas')
    document.body.append(canvas)
    at(canvas, 0, 0, 800, 600)
    at(div(document.body, 'background-color: red; opacity: 0'), 10, 10, 50, 50)
    at(div(document.body, 'background-color: red; display: none'), 10, 10, 50, 50)
    at(div(document.body, 'background-color: red; visibility: hidden'), 10, 10, 50, 50)
    at(div(document.body, 'background-color: rgba(0, 0, 0, 0.2)'), 0, 0, 800, 600)
    expect(findCovers(canvas)).toEqual([])
  })
})
