// SPDX-License-Identifier: MPL-2.0
// Real UI, touch scanner, LCD and SysEx configuration through WASM.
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
const cfg=defaults();Object.assign(cfg.instruments,{enabled:1,channel:16,cc:102});
["Piano","Basse","Nappe","Orgue","Corde","Bell","Cuivr","Percu"].forEach((name,i)=>{cfg.instruments.entries[i]={key:i+1,value:i+1,name};});
// Priority over both ordinary actions and global mode selectors.
cfg.switches[0]={type:2,channel:2,number:60,on:100,off:0,toggle:0,led:0,name:"Old key"};
cfg.modes.enabled=1;cfg.modes.selectors[1]={mode:2,behavior:0};
cfg.modes.bindings[1][0].kind=2;cfg.modes.bindings[1][0].number=40; // must never activate during selection
await client.write(0,encode(cfg));assert.deepEqual(decode(await client.read(0)),cfg);
const channels=()=>Array.from(new Uint32Array(mem.buffer,ex.web_out_pkts(),ex.web_out_n())).filter(p=>{const s=p>>>8&255;return s>=128&&s<240;});
const clear=()=>ex.web_out_clear();
const keys=mask=>{ex.web_keys(mask);run();};
const frame=()=>new Uint8Array(mem.buffer,ex.web_fb(),240*240*2).slice();
clear();const before=frame();keys(1);assert.deepEqual(channels(),[]);
const open=frame();assert.notDeepEqual(open,before,"opening shows legend before any choice");
mkdirSync("app/build/tests",{recursive:true});writeFileSync("app/build/tests/instrument-screen.rgb565",open);
keys(3);assert.deepEqual(channels(),[0x0166bf0b]);
const chosen=frame();assert.notDeepEqual(chosen,open,"chosen instrument is highlighted");
writeFileSync("app/build/tests/instrument-chosen.rgb565",chosen);
keys(1);keys(1|1<<2);assert.deepEqual(channels(),[0x0166bf0b,0x0266bf0b]);
keys(1<<2);assert.notDeepEqual(frame(),chosen,"release restores ordinary display");
keys(0);run(200);assert.deepEqual(channels(),[0x0166bf0b,0x0266bf0b],"modifier-first release and delayed touch events produce no notes/CC off");
// Holding a musical key across selection still releases its original note.
clear();keys(1<<12);const noteOn=channels().find(p=>(p>>>8&240)===144);assert(noteOn,"musical key plays with touch enabled");
keys(1|1<<12);keys(1);keys(0);
assert(channels().some(p=>(p>>>8&240)===128&&(p>>>16&127)===(noteOn>>>16&127)),"pre-held note is released");
// Unnamed keys and simultaneous modifier/choice send their fixed default values.
clear();keys(1|1<<20);keys(1<<20);keys(0);assert.deepEqual(channels(),[0x1466bf0b]);
clear();
keys(3);keys(0);assert.deepEqual(channels(),[0x0166bf0b]);
// Every one of the 26 keys works, even without a name. Includes the highest key.
for(let key=1;key<=26;key++) {
    clear();keys(1|1<<key);keys(1<<key);keys(0);
    assert.deepEqual(channels(),[(0x66bf0b|key<<24)>>>0],`physical key ${key+1}`);
}
// Knob keeps its original assignment; temporary key selectors did not change modes.
clear();ex.web_enc(3,1);run();assert(channels().some(p=>(p>>>8&240)===176&&(p>>>16&127)===74));
// Larger names remain in their own key on each octave; the first black key
// crosses the canvas strip seam and the last visible white key remains legible.
const layout=structuredClone(cfg),names=["Piano","Basse","Nappe","Orgue","Corde","Bell","Cuivr","Percu"];
layout.instruments.entries.forEach((entry,i)=>{entry.name=names[i%names.length];});
layout.instruments.entries[0].name="ABCDE";layout.instruments.entries[22].name="VWXYZ";
await client.write(0,encode(layout));keys(1);const labelsBefore=frame();keys(0);
layout.instruments.entries[0].name="ABCDF";layout.instruments.entries[22].name="VWXYA";
await client.write(0,encode(layout));keys(1);const labelsAfter=frame();
const changes=[0,0];
for(let y=0;y<240;y++)for(let x=0;x<240;x++) {
    const offset=(y*240+x)*2;
    if(labelsBefore[offset]===labelsAfter[offset]&&labelsBefore[offset+1]===labelsAfter[offset+1])continue;
    const black=x>=32&&x<=48&&y>=111&&y<128;
    const white=x>=208&&x<=224&&y>=215&&y<232;
    assert(black||white,`name update must remain in its physical column: ${x},${y}`);
    changes[black?0:1]++;
}
assert(changes.every(n=>n>0),"fifth character is visible for both black and white keys");
writeFileSync("app/build/tests/instrument-octaves.rgb565",labelsAfter);keys(0);
// The last three keys are omitted from the drawing, but their names and selection
// must still work. An omitted name must only appear once selected in the header.
layout.instruments.entries[25].name="HIDEZ";
await client.write(0,encode(layout));keys(1);const hiddenBefore=frame();keys(0);
layout.instruments.entries[25].name="WWWWW";
await client.write(0,encode(layout));keys(1);assert.deepEqual(frame(),hiddenBefore);
keys(1|1<<26);const hiddenChosen=frame();let headerChanges=0;
for(let y=0;y<240;y++)for(let x=0;x<240;x++) {
    const o=(y*240+x)*2;
    if(hiddenChosen[o]===hiddenBefore[o]&&hiddenChosen[o+1]===hiddenBefore[o+1])continue;
    assert(y<32,`omitted key changes only the selected-instrument header: ${x},${y}`);headerChanges++;
}
assert(headerChanges>50,"selected name is clearly displayed in the top line");
writeFileSync("app/build/tests/instrument-octaves-selected.rgb565",hiddenChosen);keys(0);
// Disabled chooser restores the ordinary action on the leftmost key.
cfg.instruments.enabled=0;await client.write(0,encode(cfg));clear();keys(1);keys(0);
assert(channels().some(p=>(p>>>8&255)===145&&(p>>>16&127)===60));
assert(channels().some(p=>(p>>>8&255)===129&&(p>>>16&127)===60));
// Loopy -> FM-1: all input ports update the same runtime selection without
// echoing, musical side effects, opening the chooser or writing flash.
const feedbackConfig=defaults();Object.assign(feedbackConfig.instruments,{enabled:1,channel:16,cc:102});
feedbackConfig.instruments.entries[0].name="Piano";feedbackConfig.instruments.entries[1].name="Basse";
feedbackConfig.instruments.entries[25].name="Nappe";
// Even an accidentally shared encoder CC must not be changed by selection feedback.
Object.assign(feedbackConfig.encoders[0],{cc:102,channel:16,acceleration:1});
await client.write(0,encode(feedbackConfig));
const feedbackPacket=(value,channel=15,cc=102,type=0xb0)=>(0x0b|(type|channel)<<8|cc<<16|value<<24)>>>0;
const incoming=(value,port=0,channel=15,cc=102,type=0xb0)=>{ex.web_midi_in(port,feedbackPacket(value,channel,cc,type));run();};
keys(1);keys(3);const pianoFrame=frame();keys(1);keys(5);const bassFrame=frame();
keys(1);keys(1|1<<26);const lastFrame=frame();keys(0);
const savedBefore=new Uint8Array(mem.buffer,ex.web_store(0),ex.web_store_len(0)).slice();
clear();const closedBefore=frame();incoming(1);
assert.deepEqual(channels(),[],"USB selection feedback must not echo via Bluetooth");
assert.notDeepEqual(frame().slice(0,240*20*2),closedBefore.slice(0,240*20*2),"closed chooser announces received instrument briefly");
assert.notDeepEqual(frame(),pianoFrame,"feedback alone does not open the chooser");
keys(1);assert.deepEqual(frame(),pianoFrame,"selection received while closed is remembered when opening");
incoming(2,1);assert.deepEqual(frame(),bassFrame,"BLE feedback updates open chooser");
incoming(26,2);assert.deepEqual(frame(),lastFrame,"TRS feedback updates omitted-key header");
assert.deepEqual(channels(),[],"selection messages are consumed, including USB/BLE/TRS thru");
for(const value of [0,127,26,26])incoming(value);
assert.deepEqual(frame(),lastFrame,"unmapped values and repeated feedback do not alter selection");
assert.deepEqual(channels(),[]);
for(const args of [[1,0,14],[1,0,15,101],[1,0,15,102,0x90]]) {
    incoming(...args);assert.deepEqual(frame(),lastFrame,"wrong channel, CC or message type cannot change selection");
}
keys(0);run(2200);
assert.deepEqual(new Uint8Array(mem.buffer,ex.web_store(0),ex.web_store_len(0)),savedBefore,"feedback does not schedule an autosave");
clear();ex.web_enc(3,1);run();const baseline=channels().find(p=>(p>>>8&255)===191&&(p>>>16&127)===102);assert(baseline);
clear();incoming(1);assert.deepEqual(channels(),[]);ex.web_enc(3,1);run();
assert(channels().some(p=>(p>>>8&255)===191&&(p>>>16&127)===102&&(p>>>24)===(baseline>>>24)+1),"incoming instrument CC must not change encoder value");
// Disabling the feature restores the ordinary MIDI thru path for this CC.
feedbackConfig.instruments.enabled=0;await client.write(0,encode(feedbackConfig));clear();incoming(2,1);
assert(channels().includes(feedbackPacket(2)),"disabled instrument chooser preserves ordinary thru");
client.close();console.log("instruments UI: touch, simultaneous keys, selector priority, press-only CC, release ownership, LCD, unchanged knob, selection feedback/no echo/no autosave and disabled fallback passed");
