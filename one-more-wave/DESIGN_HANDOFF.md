# Claude Design handoff

Attach `index.html` and a few screenshots (menu, commander select, battle, tower panel, reward cards, wave preview), then paste the prompt below.

---

You are the art director and UI designer for **One More Wave**, a working mobile-first strategy roguelike (tower defence with synergy building, in the spirit of The Bazaar, Bloons TD 6 and Slay the Spire, with its own identity). The gameplay is done. Your job is to make it look and feel like a premium indie game. I've attached the playable build and screenshots.

**Fantasy and tone**
Dark fantasy with magical technology: a besieged citadel, old carved stone, towers as arcane machines, energy running through the links between them. The player should feel they are wiring up an engine. Avoid dashboard or app styling, emoji, stock icons, and large blocks of text.

**What exists now**
- Battlefield: Canvas, 12×7 grid with one winding road, flat stone tiles, a purple entry portal and red exit.
- 10 towers, 5 fused towers, 12 enemies and bosses, all drawn procedurally in code with simple shapes.
- Screens: main menu, commander select, HUD, shop dock, tower panel, wave preview with risk choice, post-wave report, reward cards, pause, settings, codex, victory and defeat.
- Type: Georgia for headings, system sans for the rest.
- Palette: background #07080d, panels #12141f / #1a1d2c, borders #2e3350, text #e8e6f2, muted #8d90ab, accent #8fc8ff, gold #ffd24a.
- Rarity: common #b9c2d0, rare #4aa8ff, epic #c46bff, legendary #ffb02e.
- Tower colours: Ballista #d9b27c, Inferno #ff7a2f, Frost #7fd8ff, Venom #8ee04a, Tesla #b58cff, Mortar #e8605a, Chronos #6ef2d0, Midas #ffd24a, Parasite #e0489c, Reactor #4ac8ff.

**Where it looks weakest**
1. The battlefield is flat and repetitive: it needs depth, lighting, a sense of place, and a road that reads instantly.
2. Towers and enemies look like icons rather than characters. Each needs a distinct silhouette readable at about 40px, and upgrades and fusions should visibly change the tower.
3. Panels and buttons look like a generic dark app. They need a game UI language: frames, materials, hierarchy, iconography.
4. Reward cards all share one template. Make rarity and element feel exciting, especially legendary.
5. Combat effects and damage numbers pile up and get noisy when many enemies bunch together.
6. The main menu and commander portraits lack a focal illustration.

**Hard constraints**
- Ships as one self-contained HTML file: no external images, fonts, libraries or network requests. Art must be Canvas drawing code, inline SVG or CSS. A small open-licence font embedded as a data URI is acceptable.
- Must stay smooth on mid-range Android: no heavy per-frame shadows or filters; pre-render what you can.
- Landscape first (844×390), also portrait (390×844), 640×360 and desktop. Safe areas, no horizontal scrolling, touch targets of 40px or more, nothing that depends on hover.
- The battlefield must keep most of the screen. Tapping a tower must not resize or rotate it, and all its upgrades must be visible without scrolling. Battle notifications stay beside the board (above it in portrait), never over the road.
- Do not change gameplay, balance or saved data. Keep element ids and `data-a` attributes, which the code and tests depend on.

**Deliver, in this order**
1. Two clearly different art directions, each shown as a mock of the battle screen at 844×390. Wait for me to choose.
2. For the chosen one: a style sheet (colours, type, spacing, frames, button and card states, icon style, motion timings).
3. Mockups of every screen, landscape and portrait.
4. Production assets as code: SVG or Canvas functions for towers, enemies, bosses, tiles, portals, projectiles and card art.
5. Implementation notes mapped to the source files (`src/style.css`, `src/art.js`, `src/render.js`, `src/ui.js`), so a coding agent can apply them.
