// Pages over the film (About, Contact, Finish, Settings, the memory map), addressed by the URL
// hash (#about, #contact, #finish, #settings, #map) so each can be linked, bookmarked and closed
// with Back. While a page is open the film's scroll is held and its rendering pauses once the
// page fully covers it (Stage reads `covered`).

import { create } from 'zustand'
import { holdScroll } from '../../engine/scroll'

export type PageId = 'about' | 'contact' | 'finish' | 'settings' | 'map'
export const PAGES: PageId[] = ['about', 'contact', 'finish', 'settings', 'map']

interface PageState {
  page: PageId | null
  /** true once the open transition has fully covered the film (the canvas may stop drawing). */
  covered: boolean
  /** How the finish page was reached: 'ending' plays the dissolve into the present-day photo first. */
  mode: 'normal' | 'ending'
  open: (p: PageId, mode?: 'normal' | 'ending') => void
  close: () => void
  setCovered: (c: boolean) => void
}

const fromHash = (): PageId | null => {
  const h = location.hash.replace('#', '') as PageId
  return PAGES.includes(h) ? h : null
}

export const usePage = create<PageState>((set, get) => ({
  page: typeof location !== 'undefined' ? fromHash() : null,
  covered: false,
  mode: 'normal',
  open: (p, mode = 'normal') => {
    if (get().page === p) return
    set({ page: p, mode, covered: false })
    // push a history entry so Back closes the page instead of leaving the site
    if (location.hash !== `#${p}`) history.pushState(null, '', `#${p}`)
  },
  close: () => {
    if (!get().page) return
    set({ page: null, covered: false })
    // drop the hash without adding history (Back after closing then leaves normally)
    history.replaceState(null, '', location.pathname + location.search)
  },
  setCovered: (c) => set({ covered: c }),
}))

// the browser's Back / Forward buttons open and close pages
window.addEventListener('popstate', () => {
  const p = fromHash()
  const s = usePage.getState()
  if (p !== s.page) usePage.setState({ page: p, covered: false, mode: 'normal' })
})

// any open page holds the film's scroll (the page scrolls itself)
usePage.subscribe((s, prev) => {
  if (!!s.page !== !!prev.page) holdScroll('page', !!s.page)
})
if (usePage.getState().page) holdScroll('page', true)

/** Ask the open page to play its closing transition (e.g. before jumping to a chapter from it). */
export function leavePage() {
  window.dispatchEvent(new Event('yoki:leave-page'))
}
