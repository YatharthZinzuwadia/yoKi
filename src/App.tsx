import { useEffect, useState } from 'react'
import { initScroll } from './engine/scroll'
import { Stage } from './gl/Stage'
import { HudClock } from './gl/HudClock'
import { Cursor } from './ui/Cursor'
import { Debug } from './ui/Debug'
import { Loader } from './ui/Loader'
import { NavPill } from './ui/NavPill'
import { Annotations, Statements, Threshold } from './ui/Overlays'
import { AgeRuler, Charts, Marginalia } from './ui/info/Info'
import { Lab } from './lab/Lab'
import { ChapterPlate } from './ui/ChapterPlate'
import { Chrome } from './ui/Chrome'
import { MenuDrawer } from './ui/Menu'
import { Memories } from './ui/Memories'
import { Pages } from './ui/pages/Pages'
import './styles/pages.css'

const LAB = new URLSearchParams(location.search).get('lab')
// QA only: `?debug&hud` runs the overlays on the film clock without the 3D canvas (gl/HudClock.tsx)
const HUD = /[?&]debug\b/.test(location.search) && new URLSearchParams(location.search).has('hud')

function hasWebGL2() {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

export default function App() {
  const [gl] = useState(hasWebGL2)
  useEffect(() => {
    if (!LAB) initScroll()
  }, [])
  if (LAB) return <Lab name={LAB} />

  if (!gl)
    return (
      <div className="nogl">
        yoKi needs WebGL2 — a recent Chrome, Edge, Firefox or Safari on a desktop or laptop.
      </div>
    )

  return (
    <>
      {/* keyboard users land here first: straight to the menu, past the film's overlays */}
      <a
        className="skip-link"
        href="#menu-button"
        onClick={(e) => {
          // focus the control without a hash change (the hash addresses pages: ui/pages/router.ts)
          e.preventDefault()
          document.getElementById('menu-button')?.focus()
        }}
      >
        skip to the menu
      </a>
      {HUD ? <HudClock /> : <Stage />}
      <Statements />
      <Annotations />
      <Marginalia />
      <Charts />
      <AgeRuler />
      <Threshold />
      {/* the chapter ritual: arrival plates and next-chapter teasers (content/flow.ts) */}
      <ChapterPlate />
      <Memories />
      <NavPill />
      <Chrome />
      {/* the layered serif drawer behind the top-right menu button (chapters + every page) */}
      <MenuDrawer />
      <Loader />
      {/* About, Contact, Finish, Settings and the memory map, over everything but the cursor */}
      <Pages />
      <Cursor />
      <Debug />
    </>
  )
}
