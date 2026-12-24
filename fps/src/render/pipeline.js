import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
export async function createPipeline(ctx) {
  const renderer = ctx.renderer = new THREE.WebGLRenderer({ canvas: ctx.canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(ctx.headless ? 1 : Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  composer.addPass(new RenderPass(ctx.scene, ctx.camera));
  const ao = new N8AOPostPass(ctx.scene, ctx.camera, innerWidth, innerHeight); ao.configuration.aoRadius = 1.6; ao.configuration.intensity = 2.5; ao.configuration.gammaCorrection = false; ao.setQualityMode('Medium'); composer.addPass(ao);
  const vm = new RenderPass(ctx.viewScene, ctx.viewCamera); vm.clearPass.setClearFlags(false, true, false); vm.ignoreBackground = true; composer.addPass(vm);
  composer.addPass(new EffectPass(ctx.camera, new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1, intensity: .7 }), new ToneMappingEffect({ mode: ToneMappingMode.AGX }), new VignetteEffect({ darkness: .45, offset: .3 })));
  composer.addPass(new EffectPass(ctx.camera, new SMAAEffect()));
  return { composer, renderer, render(dt) { renderer.info.reset(); composer.render(dt); }, resize(w, h) { composer.setSize(w, h); } };
}
