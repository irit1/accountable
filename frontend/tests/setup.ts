import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

const chartSize = { width: 640, height: 300 }
const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!.get!
const clientHeight = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')!.get!

beforeEach(() => {
  // jsdom does not calculate layout. Give responsive chart containers the same
  // dimensions as the test ResizeObserver and preserve other elements' behavior.
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
    return this.classList.contains('recharts-responsive-container') ? chartSize.width : clientWidth.call(this)
  })
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
    return this.classList.contains('recharts-responsive-container') ? chartSize.height : clientHeight.call(this)
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

if (typeof ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    constructor(private callback: ResizeObserverCallback) {}
    observe(target: Element) {
      this.callback([{ target, contentRect: chartSize } as ResizeObserverEntry], this)
    }
    unobserve() {}
    disconnect() {}
  }
}
