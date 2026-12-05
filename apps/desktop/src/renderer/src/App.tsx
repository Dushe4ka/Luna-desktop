import type { ReactElement } from 'react'
import OrbView from './components/OrbView'
import PanelView from './components/PanelView'
import MainView from './views/main/MainView'

/** Один бандл, три окна: значок, панель и полное окно. Вид выбирается параметром ?view=. */
export default function App(): ReactElement {
  const view = new URLSearchParams(window.location.search).get('view')
  if (view === 'main') return <MainView />
  return view === 'panel' ? <PanelView /> : <OrbView />
}
