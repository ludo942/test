import { render } from './synth/bank.js';
onmessage = ({ data: [name, v, small] }) => { try { const r = render(name, v, small); postMessage(r, r.ch.map((c) => c.buffer)); } catch (e) { postMessage({ name, v, error: String(e) }); } };
