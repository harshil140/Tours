import { render } from 'preact'
import { useEffect } from 'preact/hooks'
import '@fontsource/grenze-gotisch/latin-600.css'
import '@fontsource/cabin/latin-400.css'
import '@fontsource/cabin/latin-500.css'
import '@fontsource/cabin/latin-700.css'
import './style.css'
import { game, useGame } from './game'
import { EventScreen, Help, Laws, Menu, NewRun, Over, Records, Replays, Sandbox, SettingsScreen } from './screens'
import { Shop } from './shop'
import { FightView, Result, Versus } from './fight'
import { sfx, unlock } from './audio'

function App() {
  const g = useGame(), t = g.toast
  useEffect(() => { if (!t) return; const k = setTimeout(() => { if (game.toast === t) { game.toast = null; game.emit() } }, 2600); return () => clearTimeout(k) }, [t])
  if (!g.loaded) return <div class="boot">Lighting the lanterns</div>
  const S = { menu: Menu, new: NewRun, laws: Laws, shop: Shop, event: EventScreen, versus: Versus, fight: FightView, result: Result, over: Over, records: Records, settings: SettingsScreen, sandbox: Sandbox, replays: Replays, help: Help }[g.screen]
  return <><S key={g.screen + (g.screen === 'fight' ? g.fight!.seed + g.fight!.a.name : '')} />{t && <div class="toast" role="status" key={t.k}>{t.text}</div>}</>
}
addEventListener('pointerdown', unlock)
addEventListener('click', e => { if ((e.target as HTMLElement).closest?.('button')) sfx('tap') })
addEventListener('pagehide', () => { game.saveRun(true) })
document.addEventListener('contextmenu', e => { if ((e.target as HTMLElement).closest?.('.tile')) e.preventDefault() })
game.load().then(() => render(<App />, document.getElementById('app')!))
if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.MODE !== 'single' && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {})
if (import.meta.env.DEV || location.hash === '#debug') (window as any).__game = game
