// SPDX-License-Identifier: MPL-2.0
// Optional real-browser test, using Chrome's debugging protocol and Node built-ins only.
// CHROME_BIN=/path/to/chrome node tests/host/editor_browser_test.mjs [app/build/emu]
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { tmpdir } from "node:os";

assert(process.env.CHROME_BIN, "Set CHROME_BIN to an installed Chrome/Chromium executable");
const root = resolve(process.argv[2] || "app/build/emu");
const profile = await mkdtemp(resolve(tmpdir(), "fm1-editor-test-"));
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const server = createServer(async (req, res) => {
  try {
    const path = resolve(root, "." + new URL(req.url, "http://localhost").pathname.replace(/\/$/, "/index.html"));
    if (!path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const mime = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".wasm": "application/wasm", ".json": "application/json" };
    res.setHeader("Content-Type", mime[extname(path)] || "application/octet-stream");
    res.end(await readFile(path));
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
let stderr = "", socket, browser;
try {
  browser = spawn(process.env.CHROME_BIN, ["--headless", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-component-update", "--disable-sync", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  browser.stderr.on("data", (b) => { stderr = (stderr + b).slice(-6000); });
  browser.on("error", (e) => { stderr += e.message; });
  let endpoint;
  for (let i = 0; i < 100; i++) {
    try {
      const [port, path] = (await readFile(resolve(profile, "DevToolsActivePort"), "utf8")).trim().split("\n");
      endpoint = `ws://127.0.0.1:${port}${path}`; break;
    } catch { await delay(50); }
  }
  assert(endpoint, `Chrome did not start: ${stderr}`);
  socket = new WebSocket(endpoint);
  await new Promise((r, reject) => { socket.onopen = r; socket.onerror = reject; });
  let id = 0;
  const pending = new Map(), errors = [];
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text);
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id); clearTimeout(p.timer);
    if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
  };
  function call(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const request = ++id;
      const timer = setTimeout(() => { pending.delete(request); reject(new Error(`Timeout: ${method}`)); }, 15000);
      pending.set(request, { resolve, reject, timer });
      socket.send(JSON.stringify({ id: request, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
  const { targetId } = await call("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
  const cdp = (method, params) => call(method, params, sessionId);
  await cdp("Runtime.enable");
  const evaluate = async (expression) => {
    const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    assert(!r.exceptionDetails, JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const waitFor = async (expression) => {
    for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await delay(50); }
    throw new Error(`Not ready: ${expression}; ${stderr}`);
  };
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1100, height: 1100, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/` });
  await waitFor("!!document.getElementById('go')");
  assert(await evaluate("document.getElementById('assign-fields').disabled"));
  await evaluate("document.getElementById('go').click()");
  await waitFor("!document.getElementById('assign-fields').disabled");
  assert.equal(await evaluate("document.querySelectorAll('#assign-rows .assign-row').length"), 4);
  await evaluate(`(() => {
    const f = document.querySelector('#assign-rows .assign-row');
    f.querySelector('[type=text]').value = 'Voice';
    f.querySelector('[type=number]').value = '20';
    f.querySelector('select').value = '2';
    f.querySelector('select[name=mode]').value = '1';
    f.dispatchEvent(new Event('input', {bubbles:true}));
    f.requestSubmit();
  })()`);
  await waitFor("document.getElementById('assign-status').textContent.includes('enregistrés')");
  await evaluate("knobs.KNOB1.hit.focus()");
  const detent = async (key, code) => {
    await cdp("Input.dispatchKeyEvent", { type: "keyDown", key, code: key, windowsVirtualKeyCode: code });
    await cdp("Input.dispatchKeyEvent", { type: "keyUp", key, code: key, windowsVirtualKeyCode: code });
  };
  await detent("ArrowUp", 38);
  await waitFor("document.getElementById('assign-midi-event').textContent.includes('mouvement +1')");
  assert((await evaluate("document.getElementById('assign-midi-event').textContent")).includes("(B1 14 41)"));
  await detent("ArrowDown", 40);
  await waitFor("document.getElementById('assign-midi-event').textContent.includes('mouvement -1')");
  assert((await evaluate("document.getElementById('assign-midi-event').textContent")).includes("(B1 14 3F)"));
  // Allow the firmware's updated framebuffer to reach the actual canvas.
  await delay(100);
  await mkdir("app/build/tests", { recursive: true });
  const shot = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  await writeFile("app/build/tests/editor-browser.png", Buffer.from(shot.data, "base64"));
  await evaluate(`(() => {
    const s = document.getElementById('assign-bank'); s.value = '1'; s.dispatchEvent(new Event('change'));
  })()`);
  await waitFor("document.querySelector('#assign-rows .assign-row input[type=number]').value === '73'");
  await evaluate(`(() => {
    const s = document.getElementById('assign-bank'); s.value = '0'; s.dispatchEvent(new Event('change'));
  })()`);
  await waitFor("document.querySelector('#assign-rows .assign-row input[type=text]').value === 'Voice'");
  const downloads = resolve("app/build/tests/downloads");
  await mkdir(downloads, { recursive: true });
  await rm(resolve(downloads, "Loopy-test.fm1-midi.json"), { force: true });
  await call("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads });
  await evaluate("document.getElementById('profile-name').value = 'Loopy test'; document.getElementById('profile-export').click()");
  await waitFor("document.getElementById('profile-status').textContent.includes('préparé')");
  let exported;
  for (let i = 0; i < 100; i++) {
    try { exported = JSON.parse(await readFile(resolve(downloads, "Loopy-test.fm1-midi.json"), "utf8")); break; }
    catch { await delay(50); }
  }
  assert.equal(exported?.assignments[0].name, "Voice");
  assert.equal(exported.assignments[0].mode, 1);
  const imported = structuredClone(exported);
  imported.name = "Imported"; imported.bank = 2;
  Object.assign(imported.assignments[8], { name: "FXbus", cc: 91, channel: 4, mode: 2 });
  const invalid = structuredClone(imported);
  invalid.assignments[15].cc = 120;
  const inputFile = resolve("app/build/tests/import-profile.json");
  const upload = async (profile) => {
    await writeFile(inputFile, JSON.stringify(profile));
    const { root } = await cdp("DOM.getDocument");
    const { nodeId } = await cdp("DOM.querySelector", { nodeId: root.nodeId, selector: "#profile-file" });
    await cdp("DOM.setFileInputFiles", { nodeId, files: [inputFile] });
  };
  await upload(invalid);
  await waitFor("document.getElementById('profile-status').textContent.includes('Import impossible')");
  assert.equal(await evaluate("document.querySelector('#assign-rows .assign-row input[type=text]').value"), "Voice");
  await evaluate("document.getElementById('profile-file').value = ''");
  await upload(imported);
  await waitFor("!document.getElementById('profile-preview').hidden");
  assert.equal(await evaluate("document.querySelector('#assign-rows .assign-row input[type=text]').value"), "Voice");
  await evaluate("document.getElementById('profile-import').click()");
  await waitFor("document.querySelector('#assign-rows .assign-row input[type=text]').value === 'FXbus'");
  await cdp("Page.reload", { ignoreCache: true });
  await waitFor("!!document.getElementById('go')");
  await evaluate("document.getElementById('go').click()");
  await waitFor("!document.getElementById('assign-fields').disabled");
  assert.equal(await evaluate("document.querySelector('#assign-rows .assign-row input[type=text]').value"), "FXbus");
  assert.equal(await evaluate("document.querySelector('#assign-rows .assign-row input[type=number]').value"), "91");
  assert.equal(await evaluate("document.querySelector('#assign-rows .assign-row select').value"), "4");
  assert.equal(await evaluate("document.querySelector('#assign-rows .assign-row select[name=mode]').value"), "2");
  // Full React editor, another tab, same companion SysEx path as the physical USB device.
  const editorTarget = await call("Target.createTarget", {url:`http://127.0.0.1:${server.address().port}/editor/`});
  const attached = await call("Target.attachToTarget",{targetId:editorTarget.targetId,flatten:true});
  const editorCDP = (method,params={}) => call(method,params,attached.sessionId);
  await editorCDP("Runtime.enable");
  const ev = async expression => {
    const r=await editorCDP("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});
    assert(!r.exceptionDetails,JSON.stringify(r.exceptionDetails));return r.result.value;
  };
  const ready = async expression => {
    for(let i=0;i<200;i++){if(await ev(expression))return;await delay(50);}
    throw new Error(`React not ready: ${expression}; status: ${await ev("document.getElementById('status')?.textContent")}`);
  };
  const click = async text => ev(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent===${JSON.stringify(text)})?.click()`);
  const field = async (label,value) => ev(`(()=>{const el=document.querySelector(${JSON.stringify(`[aria-label="${label}"]`)});if(!el)throw Error(${JSON.stringify(`Missing ${label}`)});Object.getOwnPropertyDescriptor(el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(String(value))});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`);
  await ready("!!document.getElementById('status')");
  await ready("getComputedStyle(document.documentElement).backgroundColor === 'rgb(13, 20, 32)'");
  await click("Chercher le simulateur");
  await ready("document.querySelector('[aria-label=\"Entrée MIDI\"]')?.options.length>1");
  const ids = await ev("[document.querySelector('[aria-label=\"Entrée MIDI\"]').options[1].value,document.querySelector('[aria-label=\"Sortie MIDI\"]').options[1].value]");
  await field("Entrée MIDI",ids[0]);await field("Sortie MIDI",ids[1]);await click("Connecter");
  await ready("document.getElementById('status').textContent.startsWith('Connecté')");
  await click("Lire depuis le FM-1");
  await ready("document.querySelector('[aria-label=\"Nom 1\"]').value==='FXbus'");
  await field("Nom du profil","Loopy full");await field("Nom 1","Track1");await field("CC 1",22);await field("Canal 1",5);await field("Mode 1",0);
  await click("Boutons et touches");await field("Action",2);await field("Nom de l'action","Loop");await field("Canal de l'action",2);await field("Numéro MIDI",60);await field("Valeur / vélocité appui",100);
  await click("Macros");await field("Nom de la macro","Record");await click("Ajouter une étape");await field("Délai 1 (ms)",10);await field("Numéro 1",21);await field("Valeur 1",127);
  await click("Envoyer la configuration");
  await ready("document.getElementById('status').textContent.includes('envoyée, sauvegardée et relue') && !document.getElementById('send').disabled");
  await click("Profils");await click("Sauvegarder le brouillon 1");
  await ready("document.getElementById('status').textContent.includes('Profil 1 sauvegardé')");
  // Capture real emitted messages on the virtual MIDI cable; keys use the actual UI input path.
  await ev("window.observed=[];window.cable=new BroadcastChannel('fm1-emu');cable.onmessage=e=>{if(e.data.t==='from')observed.push(Array.from(e.data.data))}");
  await evaluate("knobs.KNOB1.hit.focus()");await detent("ArrowUp",38);
  await ready("observed.some(m=>m[0]===180&&m[1]===22)");
  await evaluate("send({type:'app',key:0,vel:100,press:0})");await delay(100);
  await evaluate("send({type:'app',key:0,vel:0,press:0})");
  await ready("observed.some(m=>m[0]===145&&m[1]===60&&m[2]===100)&&observed.some(m=>m[0]===129&&m[1]===60)");
  // Configure modes through React, then exercise the physical keyboard/encoder path.
  await click("Modes");await field("Système de modes",1);
  await field("Affectation du mode",2);await field("Numéro MIDI du mode",20);await field("Canal du mode",1);
  await field("Contrôle du mode",7);await field("Affectation du mode",2);await field("Numéro MIDI du mode",7);
  await field("Mode à éditer",1);await field("Contrôle du mode",0);await field("Affectation du mode",2);await field("Numéro MIDI du mode",32);await field("Canal du mode",2);
  await field("Nom du contrôle dans ce mode","Track 2");await field("Accélération du mode",1);await field("Interpolation du mode (ms)",100);await field("Feedback du mode",0);
  await ev("document.querySelector('[aria-label=\"Aide : Affectation du mode\"]').click()");
  assert(await ev("Array.from(document.querySelectorAll('details[open]')).some(e=>e.textContent.includes('Conserver'))"));
  await ev("document.querySelector('[aria-label=\"Aide : Affectation du mode\"]').click()");
  await field("Touche de sélection",26);await field("Mode sélectionné",2);await field("Geste du sélecteur",2);
  await click("Envoyer la configuration");await ready("document.getElementById('status').textContent.includes('envoyée, sauvegardée et relue') && !document.getElementById('send').disabled");
  await ev("observed=[]");await evaluate("send({type:'app',key:26,vel:100,press:0})");await delay(400);
  await evaluate("knobs.KNOB1.hit.focus()");await detent("ArrowUp",38);
  await ready("observed.some(m=>m[0]===177&&m[1]===32&&m[2]===65)");
  await evaluate("send({type:'app',key:26,vel:0,press:0})");await delay(100);await detent("ArrowUp",38);
  await ready("observed.some(m=>m[0]===176&&m[1]===20&&m[2]===65)");
  const modesShot=await editorCDP("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
  await writeFile("app/build/tests/editor-modes.png",Buffer.from(modesShot.data,"base64"));
  await editorCDP("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert(await ev("document.documentElement.scrollWidth<=window.innerWidth"));
  const mobileModes=await editorCDP("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
  await writeFile("app/build/tests/editor-modes-mobile.png",Buffer.from(mobileModes.data,"base64"));
  await editorCDP("Emulation.setDeviceMetricsOverride",{width:1100,height:1100,deviceScaleFactor:1,mobile:false});
  // Configure the expressive preset, transfer/re-read it, then use actual sensor input.
  await click("Expression");await field("Mode expressif à éditer",0);await field("Touche expressive",4);
  await field("Affectation expressive",2);await click("Exemple : effet CC20 + intensité CC21");
  await field("Canal de l’appui",4);await field("Canal de la pression",4);
  await field("Lissage de pression (ms)",100);await field("Pression au relâchement",1);await field("Durée du retour (ms)",300);
  await click("Envoyer la configuration");await ready("document.getElementById('status').textContent.includes('envoyée, sauvegardée et relue') && !document.getElementById('send').disabled");
  assert.equal(await ev("document.querySelector('[aria-label=\"CC de pression\"]').value"),"21");
  await ev("observed=[]");await evaluate("send({type:'app',key:4,vel:100,press:0})");await delay(200);
  await evaluate("send({type:'app',key:4,vel:100,press:900})");await delay(400);
  await evaluate("send({type:'app',key:4,vel:0,press:0})");await delay(500);
  await ready("observed.some(m=>m[0]===179&&m[1]===20&&m[2]===127) && observed.some(m=>m[0]===179&&m[1]===21&&m[2]>0) && observed.some(m=>m[0]===179&&m[1]===20&&m[2]===0)");
  assert(await ev("!observed.some(m=>(m[0]&240)===144)"));
  const expressionShot=await editorCDP("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
  await writeFile("app/build/tests/editor-expression.png",Buffer.from(expressionShot.data,"base64"));
  await editorCDP("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert(await ev("document.documentElement.scrollWidth<=window.innerWidth"));
  await editorCDP("Emulation.setDeviceMetricsOverride",{width:1100,height:1100,deviceScaleFactor:1,mobile:false});
  // Stable pressure settings and per-key references survive the real editor transfer.
  await click("Pression");await field("Mesure de pression",0);await field("Sensibilité de pression (%)",120);
  await field("Lissage du capteur (ms)",40);await field("Seuil de pression (0–126)",6);
  await field("Touche à régler",4);await field("Référence appui léger (ADC)",930);await field("Référence appui ferme (ADC)",510);
  await click("Envoyer la configuration");await ready("document.getElementById('status').textContent.includes('envoyée, sauvegardée et relue') && !document.getElementById('send').disabled");
  assert.equal(await ev("document.querySelector('[aria-label=\"Référence appui léger (ADC)\"]').value"),"930");
  assert.equal(await ev("document.querySelector('[aria-label=\"Sensibilité de pression (%)\"]').value"),"120");
  const pressureShot=await editorCDP("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
  await writeFile("app/build/tests/editor-stable-pressure.png",Buffer.from(pressureShot.data,"base64"));
  await editorCDP("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert(await ev("document.documentElement.scrollWidth<=window.innerWidth"));
  await editorCDP("Emulation.setDeviceMetricsOverride",{width:1100,height:1100,deviceScaleFactor:1,mobile:false});
  await field("Mesure de pression",1);
  assert(await ev("document.querySelector('fieldset.workspace').textContent.includes('calcul historique')"));
  await field("Mesure de pression",0);
  // Instrument names/positions/values travel React -> SysEx -> WASM and back.
  await click("Instruments");await field("Sélection d’instrument",1);await field("Canal de sélection",16);await field("CC commun de sélection",102);
  assert.equal(await ev("document.querySelectorAll('.instrument-name input').length"),26);
  assert.equal(await ev("document.querySelector('[aria-label=\"Instrument à éditer\"]')"),null);
  const names=["Piano","Basse","Nappe","Orgue","Corde","Bell","Cuivr","Percu"];
  for(let i=0;i<26;i++)await field(`Nom T${i+2}`,i===25?"WWWWW":names[i%8]);
  assert(await ev("document.querySelector('.instrument-preview').textContent.includes('Piano')"));
  assert.equal(await ev("document.querySelectorAll('.instrument-preview [role=button]').length"),23);
  assert.equal(await ev("document.querySelector('.instrument-preview [aria-label=\"Éditer le nom T27\"]')"),null);
  await ev("document.querySelector('[aria-label=\"Nom T27\"]').focus()");
  await ready("document.querySelector('.instrument-preview').textContent.includes('WWWWW')");
  // Preview edits a fixed name field, without moving/reassigning any entry.
  await ev("document.querySelector('[aria-label=\"Éditer le nom T2\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
  assert.equal(await ev("document.activeElement.getAttribute('aria-label')"),"Nom T2");
  await click("Envoyer la configuration");await ready("document.getElementById('status').textContent.includes('envoyée, sauvegardée et relue') && !document.getElementById('send').disabled");
  assert.equal(await ev("document.querySelector('[aria-label=\"Nom T2\"]').value"),"Piano");
  assert.equal(await ev("document.querySelector('[aria-label=\"Nom T27\"]').value"),"WWWWW");
  const instrumentsShot=await editorCDP("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
  await writeFile("app/build/tests/editor-instruments.png",Buffer.from(instrumentsShot.data,"base64"));
  await editorCDP("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert(await ev("document.documentElement.scrollWidth<=window.innerWidth"));
  const instrumentsMobile=await editorCDP("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
  await writeFile("app/build/tests/editor-instruments-mobile.png",Buffer.from(instrumentsMobile.data,"base64"));
  await editorCDP("Emulation.setDeviceMetricsOverride",{width:1100,height:1100,deviceScaleFactor:1,mobile:false});
  await ev("observed=[]");await evaluate("send({type:'app',key:0,vel:100,press:0})");await delay(100);
  const lcdShot=await cdp("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
  await writeFile("app/build/tests/emulator-instruments.png",Buffer.from(lcdShot.data,"base64"));
  await evaluate("send({type:'app',key:1,vel:100,press:0})");
  await ready("observed.some(m=>m[0]===191&&m[1]===102&&m[2]===1)");
  await evaluate("send({type:'app',key:0,vel:0,press:0})");await delay(100);
  await evaluate("send({type:'app',key:1,vel:0,press:0})");await delay(100);
  assert.equal(await ev("observed.filter(m=>m[0]===191&&m[1]===102).length"),1);
  assert.equal(await ev("observed.filter(m=>(m[0]&240)===144).length"),0);
  // Incoming MIDI over the real virtual cable must reproduce a local selection
  // without sending a selection packet back to that cable.
  await evaluate("send({type:'app',key:0,vel:100,press:0})");await delay(100);
  await evaluate("send({type:'app',key:2,vel:100,press:0})");await delay(100);
  await evaluate("send({type:'app',key:2,vel:0,press:0})");await delay(100);
  const bassCanvas=await evaluate("document.getElementById('screen').toDataURL()");
  await evaluate("send({type:'app',key:1,vel:100,press:0})");await delay(100);
  await evaluate("send({type:'app',key:1,vel:0,press:0})");await delay(100);
  assert.notEqual(await evaluate("document.getElementById('screen').toDataURL()"),bassCanvas);
  await ev("observed=[]");
  await ev(`cable.postMessage({t:'to',emu:${JSON.stringify(ids[1].slice("fm1-emu-output-".length))},data:Uint8Array.from([191,102,2])})`);
  await waitFor(`document.getElementById('screen').toDataURL()===${JSON.stringify(bassCanvas)}`);
  await delay(100);assert.equal(await ev("observed.filter(m=>m[0]===191&&m[1]===102).length"),0);
  const feedbackShot=await cdp("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
  await writeFile("app/build/tests/emulator-instrument-feedback.png",Buffer.from(feedbackShot.data,"base64"));
  await evaluate("send({type:'app',key:0,vel:0,press:0})");await delay(100);
  // Actual mouse latch, as used to hold the modifier while clicking another key.
  await cdp("Page.bringToFront");
  const mouseKey=async(index,shift=false)=>{
    const pos=await evaluate(`(()=>{keys[${index}].hit.scrollIntoView({block:'center'});const r=keys[${index}].hit.getBoundingClientRect();return {x:r.left+r.width/2,y:r.bottom-10};})()`);
    await cdp("Input.dispatchMouseEvent",{type:"mousePressed",...pos,button:"left",buttons:1,clickCount:1,modifiers:shift?8:0});
    await delay(100); // allow a firmware UI scan while the key is physically down
    await cdp("Input.dispatchMouseEvent",{type:"mouseReleased",...pos,button:"left",buttons:0,clickCount:1,modifiers:shift?8:0});
  };
  await ev("observed=[]");await mouseKey(0,true);await delay(100);
  assert.equal(await evaluate("keyLatched & 1"),1,"mouse shift-click must latch physical key 1");
  await mouseKey(26);
  await ready("observed.some(m=>m[0]===191&&m[1]===102&&m[2]===26)");
  await mouseKey(0,true);await delay(100);
  // Reading into a modified draft must require a visible confirmation.
  await click("Encodeurs");await field("Nom 1","Unsaved");await click("Lire depuis le FM-1");
  await ready("document.getElementById('status').textContent.includes('Confirmez')");
  assert.equal(await ev("document.querySelector('[aria-label=\"Nom 1\"]').value"),"Unsaved");
  await click("Remplacer le brouillon");
  assert.equal(await ev("document.querySelector('[aria-label=\"Nom 1\"]').value"),"Track1");
  await editorCDP("Emulation.setDeviceMetricsOverride",{width:1280,height:1100,deviceScaleFactor:1,mobile:false});
  const editorShot=await editorCDP("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
  await writeFile("app/build/tests/editor-full.png",Buffer.from(editorShot.data,"base64"));
  await cdp("Page.reload",{ignoreCache:true});
  await ready("document.getElementById('status').textContent.includes('déconnecté')");
  assert.equal(await ev("document.querySelector('[aria-label=\"Nom 1\"]').value"),"Track1");
  assert.deepEqual(errors, []);
  console.log("browser editor: basic panel, React, virtual MIDI SysEx, buttons, macros, profile slot, conflict, disconnect passed");
} finally {
  socket?.close();
  if (browser && browser.exitCode === null) {
    const stopped = new Promise((r) => browser.once("exit", r));
    browser.kill(); await stopped;
  }
  await new Promise((r) => server.close(r));
  await rm(profile, { recursive: true, force: true });
}
