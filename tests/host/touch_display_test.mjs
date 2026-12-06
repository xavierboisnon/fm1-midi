// SPDX-License-Identifier: MPL-2.0
// Calibration readout must be visible and refresh while MIDI pressure is saturated.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {Companion} from "../../base/web/companion/companion.js";
import {defaults,encode,decode} from "../../editor/src/model.js";
let mem;
const wasi=new Proxy({clock_time_get:(_,__,out)=>{new DataView(mem.buffer).setBigUint64(out,0n,true);return 0;},fd_write:(_,__,___,out)=>{new DataView(mem.buffer).setUint32(out,0,true);return 0;}},{get:(t,k)=>t[k]||(()=>0)});
const {instance}=await WebAssembly.instantiate(readFileSync(process.argv[2]||"app/build/emu/app.wasm"),{wasi_snapshot_preview1:wasi,env:new Proxy({},{get:()=>()=>0})});
const ex=instance.exports;mem=ex.memory;ex._initialize?.();ex.web_boot();
const run=(n=50)=>{for(let i=0;i<n;i++)ex.web_render(128);};run();
const input=new EventTarget();
const output={send(bytes){new Uint8Array(mem.buffer,ex.web_sx_in_buf(),bytes.length).set(bytes);ex.web_sx_in(bytes.length);run(10);const length=ex.web_sx_out_len();const data=new Uint8Array(mem.buffer,ex.web_sx_out_buf(),length).slice();ex.web_sx_out_clear();let start=0;for(let i=0;i<data.length;i++)if(data[i]===247){const event=new Event("midimessage");event.data=data.slice(start,i+1);input.dispatchEvent(event);start=i+1;}}};
const client=new Companion(input,output,{timeout:100,tries:1});
const cfg=defaults();cfg.pressure.threshold=0;cfg.pressure.sensitivity=200;cfg.pressure.smoothing=0;
await client.write(0,encode(cfg));
ex.web_buttons(1<<5);run();ex.web_buttons(0);run();ex.web_enc(0,1);run();
const frame=()=>new Uint8Array(mem.buffer,ex.web_fb(),240*240*2).slice();
const region=()=>{const f=frame(),out=[];for(let y=123;y<136;y++)for(let x=8;x<160;x++)out.push(f[(y*240+x)*2],f[(y*240+x)*2+1]);return out;};
const idle=region();
ex.web_key(4,127,0);run(300);const held=region();
assert.notDeepEqual(held,idle,"visible calibration row must change from the idle hint to the held key/raw value");
ex.web_out_clear();ex.web_key(4,127,700);run(400);const pressed=region();
assert.notDeepEqual(pressed,held,"raw readout must refresh even when pressure remains saturated at 127");
const messages=Array.from(new Uint32Array(mem.buffer,ex.web_out_pkts(),ex.web_out_n())).filter(p=>(p>>>8&240)===0xa0);
assert.equal(messages.length,0,"this refresh test must not rely on an aftertouch MIDI value change");
mkdirSync("app/build/tests",{recursive:true});writeFileSync("app/build/tests/touch-calibration.rgb565",frame());
ex.web_key(4,0,0);run(100);assert.deepEqual(region(),idle,"release must restore a visible idle hint");
console.log("touch display: calibration row visible, raw changes redraw independently of MIDI pressure, release restores hint");
