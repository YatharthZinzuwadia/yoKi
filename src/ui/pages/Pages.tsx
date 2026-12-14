// Mounts whichever page the URL hash names (router.ts), and opens the finish page by itself
// when the film reaches its very end (engine/flow.ts 'finish' beat).

import { useEffect } from 'react'
import { flow } from '../../engine/flow'
import { About } from './About'
import { Contact } from './Contact'
import { Finish } from './Finish'
import { MemoryMap } from './MemoryMap'
import { usePage } from './router'
import { SettingsPage } from './SettingsPage'

export function Pages() {
  const page = usePage((s) => s.page)

  // the end of the take: the summit gives way to the present-day photo and the credits
  useEffect(
    () =>
      flow.on((b) => {
        if (b === 'finish') usePage.getState().open('finish', 'ending')
      }),
    [],
  )

  // `key` remounts the sheet when switching pages, so each plays its own entrance
  switch (page) {
    case 'about':
      return <About key="about" />
    case 'contact':
      return <Contact key="contact" />
    case 'finish':
      return <Finish key="finish" />
    case 'settings':
      return <SettingsPage key="settings" />
    case 'map':
      return <MemoryMap key="map" />
    default:
      return null
  }
}
