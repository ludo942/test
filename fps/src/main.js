import * as THREE from 'three';
import { Events } from './core/events.js';
import { Input } from './core/input.js';
import { createPhysics } from './core/physics.js';
import { createNav } from './core/nav.js';
import { createPipeline } from './render/pipeline.js';
import { createLighting } from './render/lighting.js';
import { createMaterials } from './materials/library.js';
import { createLevel } from './world/level.js';
import { createPlayer } from './player/controller.js';
import { createWeapons } from './weapons/system.js';
import { createEnemies } from './enemies/manager.js';
import { createFx } from './fx/index.js';
import { createAudio } from './audio/index.js';
import { createUI } from './ui/index.js';
import { createMatch } from './game/match.js';
import { createPickups } from './game/pickups.js';
import { createCinematics } from './cinematics/index.js';
import { createChase, loadChaseModels } from './chase/index.js';
import { createVehicles } from './vehicles/index.js';

const params = new URLSearchParams(location.search);
const saved = (() => { try { return JSON.parse(localStorage.getItem('blacktide.settings') || '{}'); } catch { return {}; } })();

async function boot() {
  const canvas = document.getElementById('c'), events = new Events();
  const ctx = window.__game = {
    THREE, params, canvas, events, headless: params.has('headless'),
    settings: { quality: params.get('q') || saved.quality || 'high', fov: 80, sensitivity: 1, volume: .8, ...saved },
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(65, innerWidth / innerHeight, .05, 900),
    viewScene: new THREE.Scene(), viewCamera: new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .01, 10),
    time: 0, dt: 0, frame: 0, paused: false, timeScale: 1, ready: false,
  };
  if (params.get('q')) ctx.settings.quality = params.get('q');
  ctx.scene.add(ctx.camera);
  ctx.input = new Input(canvas, events);
  // Hand the browser a frame between steps so the loading bar can paint (timeout covers background tabs).
  const step = (name) => { events.emit('load:step', { name }); return ctx.headless ? null : new Promise((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); })); }); };
  ctx.ui = await createUI(ctx);                       await step('render');
  ctx.pipeline = await createPipeline(ctx);           await step('physics');
  ctx.physics = await createPhysics();                await step('materials');
  ctx.materials = await createMaterials(ctx);         await step('lighting');
  ctx.lighting = await createLighting(ctx);           await step('world');
  ctx.carModels = await loadChaseModels(ctx); ctx.level = await createLevel(ctx);                 ctx.physics.world.step(); await step('navigation');
  ctx.nav = await createNav(ctx);                     await step('audio');
  ctx.audio = await createAudio(ctx);                 await step('effects');
  ctx.fx = await createFx(ctx);                       await step('player');
  ctx.player = await createPlayer(ctx);               await step('weapons');
  ctx.vehicles = createVehicles(ctx);
  ctx.weapons = await createWeapons(ctx);             await step('enemies');
  ctx.enemies = await createEnemies(ctx);             await step('chase');
  ctx.chase = createChase(ctx); if (ctx.level.mood === 'night') ctx.chase.load(); await step('match');
  ctx.match = await createMatch(ctx); ctx.pickups = createPickups(ctx); ctx.cinematics = createCinematics(ctx);

  ctx.update = (raw) => {
    ctx.cinematics.tick(raw);
    const dt = Math.min(raw, 1 / 20) * ctx.timeScale; ctx.dt = dt; ctx.frame++;
    if (!ctx.paused) {
      ctx.time += dt; ctx.chase.update(dt);
      ctx.player.update(dt); ctx.cinematics.view(raw); ctx.enemies.update(dt); ctx.physics.update(dt); ctx.weapons.update(dt);
      ctx.level.update?.(dt); ctx.fx.update(dt); ctx.match.update(dt); ctx.pickups.update(dt);
    }
    ctx.lighting.update(dt); if (ctx.chase.active) ctx.pipeline.worldVelocity.set(0, 0, 0);   // the van really moves: only the speed streaks need its velocity
    ctx.audio.update(dt); ctx.ui.update(raw); ctx.input.endFrame();
  };
  ctx.render = () => ctx.pipeline.render(ctx.dt || 1 / 60);
  const resize = () => { const a = innerWidth / innerHeight; ctx.camera.aspect = ctx.viewCamera.aspect = a; ctx.camera.updateProjectionMatrix(); ctx.viewCamera.updateProjectionMatrix(); ctx.pipeline.resize(innerWidth, innerHeight); };
  addEventListener('resize', resize); resize();
  const { installShots } = await import('./core/shots.js'); installShots(ctx);
  ctx.fx.update(0);                                    // measures the ambient light now: reading it back stalls the first frame otherwise
  ctx.ready = true; events.emit('load:done');
  if (ctx.headless) return;                            // tools drive update()/render() by hand
  let last = performance.now();
  const loop = (t) => { requestAnimationFrame(loop); const dt = Math.max(0, (t - last) / 1000); last = t; ctx.update(dt); ctx.render(); };
  requestAnimationFrame(loop);
}
boot().catch((e) => { console.error(e); window.__error = String(e.stack || e); const d = document.createElement('pre'); d.style.cssText = 'position:fixed;inset:20px;color:#f66;font:14px monospace;white-space:pre-wrap'; d.textContent = 'BLACKTIDE failed to start\n' + (e.stack || e); document.body.append(d); });
