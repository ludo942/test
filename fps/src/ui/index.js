export async function createUI(ctx) {
  const el = document.getElementById('ui'); el.innerHTML = '<div id="h" style="position:absolute;right:30px;bottom:24px;color:#fff;font:600 28px sans-serif"></div><div style="position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;background:#fff"></div><button id="s" style="position:absolute;left:50%;top:60%;pointer-events:auto">DEPLOY</button>';
  const h = el.querySelector('#h'), s = el.querySelector('#s'); s.onclick = () => { ctx.audio.resume(); ctx.input.lock(); ctx.match.start(); ctx.ui.hideMenu(); };
  return { hideMenu() { s.style.display = 'none'; }, showMenu() { s.style.display = ''; }, setHudVisible(v) { el.style.display = v ? '' : 'none'; }, update() { if (ctx.weapons) h.textContent = `${Math.ceil(ctx.player.health)}  |  ${ctx.weapons.current.ammo} / ${ctx.weapons.current.reserve}`; } };
}
