import type { ReactElement } from 'react'
import MainView from './views/main/MainView'
import OrbView from './views/orb/OrbView'
import PanelView from './views/panel/PanelView'

/** Один бандл, три окна: значок, панель и полное окно. Вид выбирается параметром ?view=. */
export default function App(): ReactElement {
  const view = new URLSearchParams(window.location.search).get('view')
  if (view === 'main') return <MainView />
  return view === 'panel' ? <PanelView /> : <OrbView />
}
