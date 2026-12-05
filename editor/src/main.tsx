// SPDX-License-Identifier: MPL-2.0
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BUTTONS, TYPES, defaults, parse, validate } from "./model.js";
import { Access, Client } from "./client";
import { accessFor } from "./client";
import "./style.css";

type Encoder = {cc:number;channel:number;mode:number;name:string;ramp:number;acceleration:number;ignoreFeedback:number};
type Binding = {type:number;channel:number;number:number;on:number;off:number;toggle:number;led:number;name:string};
type Step = {delay:number;type:number;channel:number;number:number;value:number};
type Config = {format:string;version:number;name:string;bank:number;encoders:Encoder[];switches:Binding[];macros:{name:string;steps:Step[]}[]};
const CHANNELS=Array.from({length:17},(_,i)=>i ? String(i) : "Général");
const clone = <T,>(v:T):T => JSON.parse(JSON.stringify(v));
function Select({label,value,options,onChange,disabled=false}: {label:string;value:number;options:string[];onChange:(n:number)=>void;disabled?:boolean}) {
    return <label>{label}<select aria-label={label} value={value} disabled={disabled} onChange={e=>onChange(Number(e.target.value))}>{options.map((s,i)=><option key={i} value={i}>{s}</option>)}</select></label>;
}
function NumberField({label,value,onChange,max=127}: {label:string;value:number;onChange:(n:number)=>void;max?:number}) {
    return <label>{label}<input aria-label={label} type="number" min="0" max={max} value={value} onChange={e=>onChange(e.target.valueAsNumber)}/></label>;
}
function NameField({label,value,onChange,max=8}: {label:string;value:string;onChange:(s:string)=>void;max?:number}) {
    return <label>{label}<input aria-label={label} value={value} maxLength={max} pattern={`[ -~]{0,${max}}`} onChange={e=>onChange(e.target.value)}/></label>;
}
function App() {
    const [config,setConfig]=useState<Config>(defaults());
    const [dirty,setDirty]=useState(false), [tab,setTab]=useState("Encodeurs"), [selected,setSelected]=useState(0), [macro,setMacro]=useState(0);
    const [access,setAccess]=useState<Access|null>(null), [ports,setPorts]=useState(0), [input,setInput]=useState(""), [output,setOutput]=useState("");
    const [client,setClient]=useState<Client|null>(null), [status,setStatus]=useState("Créez une configuration hors ligne, ou connectez le simulateur / le FM-1.");
    const [busy,setBusy]=useState(false), [connected,setConnected]=useState(""), [progress,setProgress]=useState(0), [slots,setSlots]=useState<number[]>([]);
    const [pending,setPending]=useState<Config|null>(null);
    const mounted=useRef(true), current=useRef<Client|null>(null);
    useEffect(()=>()=>{mounted.current=false;current.current?.close();},[]);
    useEffect(()=>{
        if(!access)return;
        const change=()=>{
            setPorts(n=>n+1);
            const c=current.current;
            if(c && (c.input.state!=="connected" || c.output.state!=="connected")) {c.close();current.current=null;setClient(null);setConnected("");setStatus("Port déconnecté. Brouillon conservé ; reconnectez puis relisez avant l'envoi.");}
        };
        access.addEventListener("statechange",change);change();
        return ()=>access.removeEventListener("statechange",change);
    },[access]);
    const update=(fn:(c:Config)=>void)=>{setConfig(c=>{const next=clone(c);fn(next);return next;});setDirty(true);};
    const task=async(fn:()=>Promise<void>)=>{
        setBusy(true);setProgress(0);
        try {await fn();}catch(e){if(mounted.current)setStatus(`Erreur : ${String(e).includes("busy") ? "Appareil occupé : relâchez les commandes et arrêtez lecture / macro avant de réessayer." : e instanceof Error?e.message:String(e)}`);}finally{if(mounted.current)setBusy(false);}
    };
    const onProgress=(done:number,total:number)=>setProgress(total?Math.round(done/total*100):0);
    const discover=(simulator:boolean)=>task(async()=>{
        current.current?.close();current.current=null;setClient(null);setConnected("");
        const a=await accessFor(simulator);setAccess(a);setInput("");setOutput("");setPorts(n=>n+1);
        setStatus(simulator?"Démarrez l'émulateur dans un autre onglet de cette origine, puis sélectionnez ses deux ports.":"Sélectionnez les ports d'entrée et de sortie du FM-1.");
    });
    const connect=()=>task(async()=>{
        const i=access?.inputs.get(input),o=access?.outputs.get(output);if(!i||!o)throw new Error("Sélectionnez une entrée et une sortie.");
        current.current?.close();const c=new Client(i,o);current.current=c;
        try {const name=await c.connect();setClient(c);setConnected(name);setStatus("Connecté. Cliquez sur Lire pour charger les réglages, ou envoyez votre brouillon explicitement.");const files=await c.files();setSlots(files.filter(f=>f.index>0&&f.size>0).map(f=>f.index));}
        catch(e){c.close();current.current=null;setClient(null);setConnected("");throw e;}
    });
    const read=()=>task(async()=>{
        if(!client)return;const next=await client.read(0,onProgress);if(current.current!==client)return;
        if(dirty){setPending(next);setStatus("Lecture terminée. Confirmez ci-dessous le remplacement du brouillon.");}else{setConfig(next);setDirty(false);setStatus("Configuration lue depuis le FM-1.");}
    });
    const send=()=>task(async()=>{
        if(!client)return;const next=validate(config);await client.write(next,0,onProgress);if(current.current!==client)return;
        const checked=await client.read(0,onProgress);
        if(JSON.stringify(checked)!==JSON.stringify(next))throw new Error("La relecture diffère du brouillon.");
        setConfig(checked);setDirty(false);setStatus("Configuration envoyée, sauvegardée et relue.");
    });
    const slot=(index:number,save:boolean)=>task(async()=>{
        if(!client)return;
        if(save){await client.write(validate(config),index,onProgress);setSlots(s=>Array.from(new Set([...s,index])));setStatus(`Profil ${index} sauvegardé sur l'appareil (configuration active inchangée).`);}
        else{const next=await client.read(index,onProgress);if(current.current!==client)return;setPending(next);setStatus(`Profil ${index} lu. Remplacez le brouillon, puis cliquez sur Envoyer pour l'activer.`);}
    });
    const exportFile=()=>{
        try{const c=validate(config),url=URL.createObjectURL(new Blob([JSON.stringify(c,null,2)+"\n"],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=(c.name||"FM1")+".fm1-midi.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setStatus("Fichier de configuration exporté.");}catch(e){setStatus(String(e));}
    };
    const eindex=config.bank*4, sindex=config.bank*41+selected, binding=config.switches[sindex];
    const reserved=[33,38].includes(selected);
    void ports;
    return <main>
        <header><div><p className="eyebrow">M-VAVE FM-1 · MIDI</p><h1>Votre contrôleur, vos commandes.</h1><p>Préparez vos banques, actions et profils pour votre projet musical.</p></div><a href="../" target="_blank" rel="noreferrer">Ouvrir l'émulateur ↗</a></header>
        <section aria-label="Connexion"><h2>Connexion <span className={client?"badge online":"badge"}>{client?connected:"Hors ligne"}</span></h2>
            <div className="actions"><button disabled={busy} onClick={()=>discover(true)}>Chercher le simulateur</button><button disabled={busy} onClick={()=>discover(false)}>Autoriser MIDI USB / Bluetooth / SysEx</button>
            {client&&<button disabled={busy} onClick={()=>{client.close();current.current=null;setClient(null);setConnected("");setStatus("Déconnecté. Brouillon conservé.");}}>Déconnecter</button>}</div>
            {access&&<div className="row"><label>Entrée MIDI<select aria-label="Entrée MIDI" value={input} disabled={busy||!!client} onChange={e=>setInput(e.target.value)}><option value="">Choisir une entrée</option>{[...access.inputs.values()].map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Sortie MIDI<select aria-label="Sortie MIDI" value={output} disabled={busy||!!client} onChange={e=>setOutput(e.target.value)}><option value="">Choisir une sortie</option>{[...access.outputs.values()].map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button disabled={busy||!!client||!input||!output} onClick={connect}>Connecter</button></div>}
            <p id="status" role="status" aria-live="polite">{status}</p>{busy&&<progress value={progress} max="100" aria-label="Transfert"/>}
        </section>
        <section><fieldset disabled={busy} className="identity"><div className="row"><NameField label="Nom du profil" max={16} value={config.name} onChange={s=>update(c=>{c.name=s;})}/><Select label="Banque active" value={config.bank} options={["A","B","C","D"]} onChange={n=>update(c=>{c.bank=n;})}/><span className="badge">{dirty?"Brouillon modifié":"Brouillon prêt"}</span></div></fieldset>
            <div className="actions"><button id="read" disabled={busy||!client} onClick={read}>Lire depuis le FM-1</button><button id="send" className="primary" disabled={busy||!client} onClick={send}>Envoyer la configuration</button><button disabled={busy} onClick={exportFile}>Exporter JSON</button><label className="file">Importer JSON<input aria-label="Importer JSON" type="file" accept=".json,application/json" disabled={busy} onChange={ev=>{const f=ev.target.files?.[0];ev.target.value="";if(!f)return;if(f.size>65536){setStatus("Fichier trop volumineux (64 Kio).");return;}task(async()=>{setPending(parse(await f.text()));setStatus("Fichier vérifié : confirmez le remplacement du brouillon.");});}}/></label></div>
            {pending&&<aside><p>Remplacer le brouillon par « {pending.name||"Sans nom"} » ? Les changements non exportés seront perdus. L'appareil sera modifié uniquement après Envoyer.</p><button disabled={busy} onClick={()=>{setConfig(pending);setPending(null);setDirty(true);setStatus("Brouillon remplacé. Envoyez-le pour l'activer.");}}>Remplacer le brouillon</button><button onClick={()=>setPending(null)}>Annuler</button></aside>}
        </section>
        <nav aria-label="Réglages">{["Encodeurs","Boutons et touches","Macros","Profils"].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
        <fieldset disabled={busy} className="workspace">
        {tab==="Encodeurs"&&<><h2>Banque {"ABCD"[config.bank]} · 4 encodeurs</h2><p>Les modes relatifs envoient le mouvement ; la position provient du feedback du logiciel.</p><div className="cards">{config.encoders.slice(eindex,eindex+4).map((e,k)=>{
            const patch=(key:keyof Encoder,v:string|number)=>update(c=>{(c.encoders[eindex+k] as any)[key]=v;});
            return <article key={k}><h3>Encodeur {k+1}</h3><NameField label={`Nom ${k+1}`} value={e.name} onChange={v=>patch("name",v)}/><div className="row"><NumberField label={`CC ${k+1}`} value={e.cc} max={119} onChange={v=>patch("cc",v)}/><Select label={`Canal ${k+1}`} value={e.channel} options={CHANNELS} onChange={v=>patch("channel",v)}/></div><Select label={`Mode ${k+1}`} value={e.mode} options={["Absolu","Relatif offset 64","Relatif complément à deux"]} onChange={v=>patch("mode",v)}/><Select label={`Accélération ${k+1}`} value={e.acceleration} options={["CTL-1","Désactivée","Douce"]} onChange={v=>patch("acceleration",v)}/><NumberField label={`Interpolation ${k+1} (ms)`} value={e.ramp} max={2000} onChange={v=>patch("ramp",v)}/><Select label={`Feedback ${k+1}`} value={e.ignoreFeedback} options={["Suivre et arrêter la rampe","Ignorer"]} onChange={v=>patch("ignoreFeedback",v)}/><small>Accélération et interpolation : mode absolu uniquement.</small></article>;
        })}</div></>}
        {tab==="Boutons et touches"&&<><h2>Actions · banque {"ABCD"[config.bank]}</h2><p>HOME et REC restent réservés. SELECT change de banque par défaut ; vous pouvez aussi assigner une touche à une banque ou à un profil.</p><Select label="Commande physique" value={selected} options={[...Array.from({length:27},(_,i)=>`Touche ${i+1}`),...BUTTONS]} onChange={setSelected}/><article><h3>{selected<27?`Touche ${selected+1}`:BUTTONS[selected-27]} {reserved&&"· réservée"}</h3><div className="row"><NameField label="Nom de l'action" value={binding.name} onChange={v=>update(c=>{c.switches[sindex].name=v;})}/><Select label="Action" disabled={reserved} value={binding.type} options={TYPES} onChange={v=>update(c=>{const s=c.switches[sindex];s.type=v;s.number=0;s.toggle=0;s.on=127;})}/><Select label="Canal de l'action" value={binding.channel} options={CHANNELS} onChange={v=>update(c=>{c.switches[sindex].channel=v;})}/></div>
        <div className="row"><NumberField label={binding.type===4?"Macro (0–3)":binding.type===5?"Banque (0=A, 3=D)":binding.type===6?"Profil (0–3)":"Numéro MIDI"} value={binding.number} max={[4,5,6].includes(binding.type)?3:binding.type===1?119:127} onChange={v=>update(c=>{c.switches[sindex].number=v;})}/><NumberField label="Valeur / vélocité appui" value={binding.on} onChange={v=>update(c=>{c.switches[sindex].on=v;})}/><NumberField label="Valeur CC relâchement" value={binding.off} onChange={v=>update(c=>{c.switches[sindex].off=v;})}/><Select label="Comportement" value={binding.toggle} disabled={![1,2].includes(binding.type)} options={["Momentané","Toggle"]} onChange={v=>update(c=>{c.switches[sindex].toggle=v;})}/><Select label="LED" value={binding.led} options={["Automatique","Éteinte","Allumée","Feedback MIDI"]} onChange={v=>update(c=>{c.switches[sindex].led=v;})}/></div><p>Program Change : numéro 0–127, envoyé à l'appui. Note : un Note Off est envoyé au relâchement, ou au second appui en toggle. Le nom est affiché lors de l'appui.</p></article></>}
        {tab==="Macros"&&<><h2>Macros MIDI</h2><p>4 macros de 8 étapes maximum, 30 secondes au total. Une nouvelle macro remplace la précédente et libère ses notes. Les notes encore actives sont arrêtées à la fin ; REC arrête aussi la macro.</p><div className="row"><Select label="Macro" value={macro} options={["1","2","3","4"]} onChange={setMacro}/><NameField label="Nom de la macro" value={config.macros[macro].name} onChange={v=>update(c=>{c.macros[macro].name=v;})}/></div>{config.macros[macro].steps.map((s,i)=><article key={i}><h3>Étape {i+1}</h3><div className="row"><NumberField label={`Délai ${i+1} (ms)`} max={10000} value={s.delay} onChange={v=>update(c=>{c.macros[macro].steps[i].delay=v;})}/><Select label={`Message ${i+1}`} value={s.type} options={["CC","Note On","Note Off","Program Change"]} onChange={v=>update(c=>{c.macros[macro].steps[i].type=v;c.macros[macro].steps[i].number=0;})}/><Select label={`Canal étape ${i+1}`} value={s.channel} options={CHANNELS} onChange={v=>update(c=>{c.macros[macro].steps[i].channel=v;})}/><NumberField label={`Numéro ${i+1}`} max={s.type===0?119:127} value={s.number} onChange={v=>update(c=>{c.macros[macro].steps[i].number=v;})}/><NumberField label={`Valeur ${i+1}`} value={s.value} onChange={v=>update(c=>{c.macros[macro].steps[i].value=v;})}/><button onClick={()=>update(c=>{c.macros[macro].steps.splice(i,1);})}>Supprimer</button></div></article>)}<button disabled={config.macros[macro].steps.length>=8} onClick={()=>update(c=>{c.macros[macro].steps.push({delay:0,type:0,channel:0,number:20,value:127});})}>Ajouter une étape</button></>}
        {tab==="Profils"&&<><h2>Quatre profils sur le FM-1</h2><p>Chaque emplacement garde les banques, actions, macros et options. Sauvegarder copie le brouillon dans un emplacement sans l'activer. Charger prépare un brouillon ; Envoyer l'active. Une action physique « Profil » permet ensuite de le rappeler directement.</p><div className="cards">{[1,2,3,4].map(i=><article key={i}><h3>Profil {i}</h3><p>{slots.includes(i)?"Enregistré":"Vide ou non connecté"}</p><button disabled={!client} onClick={()=>slot(i,true)}>Sauvegarder le brouillon {i}</button><button disabled={!client||!slots.includes(i)} onClick={()=>slot(i,false)}>Charger le profil {i}</button></article>)}</div></>}
        </fieldset><footer>Testez dans l'émulateur avant tout déploiement. Aucun flashage depuis cet éditeur. Les noms utilisent les caractères ASCII imprimables.</footer>
    </main>;
}
createRoot(document.getElementById("root")!).render(<App/>);
