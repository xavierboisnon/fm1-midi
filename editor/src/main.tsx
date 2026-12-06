// SPDX-License-Identifier: MPL-2.0
import React, { useEffect, useId, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BUTTONS, TYPES, MODE_TYPES, MODE_CONTROLS, JSON_MAX_BYTES, expressionBindingDefaults, defaults, parse, validate } from "./model.js";
import { Access, Client } from "./client";
import { accessFor } from "./client";
import "./style.css";

type Encoder = {cc:number;channel:number;mode:number;name:string;ramp:number;acceleration:number;ignoreFeedback:number};
type Binding = {type:number;channel:number;number:number;on:number;off:number;toggle:number;led:number;name:string};
type Step = {delay:number;type:number;channel:number;number:number;value:number};
type ModeBinding = {name:string;ramp:number;acceleration:number;ignoreFeedback:number;kind:number;channel:number;number:number;on:number;off:number;toggle:number;led:number};
type Modes = {enabled:number;startup:number;hold:number;names:string[];selectors:{mode:number;behavior:number}[];bindings:ModeBinding[][]};
type InstrumentEntry = {key:number;value:number;name:string};
type Instruments = {enabled:number;channel:number;cc:number;entries:InstrumentEntry[]};
type Expression = {policy:number;action:number;channel:number;number:number;on:number;off:number;toggle:number;velocity:number;velMin:number;velMax:number;velCurve:number;pressure:number;pressureChannel:number;pressureNumber:number;minimum:number;maximum:number;curve:number;release:number;releaseValue:number;reserved:number;smoothing:number;returnTime:number};
type Pressure = {mode:number;threshold:number;sensitivity:number;curve:number;smoothing:number;keys:{light:number;firm:number}[]};
type Config = {pressure:Pressure;expression:Expression[][];instruments:Instruments;modes:Modes;format:string;version:number;name:string;bank:number;encoders:Encoder[];switches:Binding[];macros:{name:string;steps:Step[]}[]};
const CHANNELS=Array.from({length:17},(_,i)=>i ? String(i) : "Général");
const clone = <T,>(v:T):T => JSON.parse(JSON.stringify(v));
const HELP = {
    cc: "Le CC est le numéro de la commande MIDI (0–119). Choisissez le même numéro dans le logiciel à piloter, par exemple pour le volume ou un filtre.",
    channel: "Le canal sépare les destinations MIDI (1–16). Général suit le canal choisi avec ALGORITHM sur le FM-1. Le logiciel doit écouter ce même canal.",
    mode: "Absolu envoie une valeur de 0 à 127. Relatif envoie seulement « augmenter / diminuer ». Choisissez le format relatif attendu par votre logiciel : offset 64 (+1 = 65, −1 = 63) ou complément à deux (+1 = 1, −1 = 127).",
    acceleration: "Plus vous tournez vite, plus la valeur change à chaque cran. CTL-1 : effet marqué ; Douce : effet réduit ; Désactivée : variation constante, pratique pour les réglages précis. Mode absolu uniquement.",
    ramp: "L’interpolation lisse le changement en envoyant des valeurs intermédiaires. 0 ms : immédiat. 500 ms : environ une demi-seconde pour atteindre la cible si vous arrêtez de tourner. Chaque nouveau mouvement relance la transition. Mode absolu uniquement.",
    feedback: "Le feedback est une valeur MIDI renvoyée par le logiciel. Suivre recale le FM-1 sur cette valeur et arrête la transition en cours. Ignorer conserve la valeur locale. Le logiciel doit envoyer le même CC sur le même canal.",
    behavior: "Momentané : appuyer active, relâcher désactive. Toggle : un appui active, le suivant désactive. Utile pour un interrupteur marche/arrêt.",
    led: "Automatique suit l’action locale ; Éteinte / Allumée impose l’état. Feedback MIDI suit un CC ou une Note reçu sur le même canal et numéro : le logiciel doit renvoyer cet état.",
    assignment: "Conserver : ce mode laisse la dernière affectation de ce contrôle intacte. Personnaliser : définit ici son nom et ses réglages MIDI. Réglage classique : reprend le réglage de la banque A–D active pour un knob, ou la fonction habituelle de navigation pour SELECT/ALGORITHM/PRESET. Désactivé : le contrôle ne déclenche rien dans ce mode.",
    selector: "Choisissez une touche ou un bouton puis le mode qu’il sélectionne. Ce sélecteur reste identique dans tous les modes ; sa LED indique le mode actif. HOME et REC sont réservés.",
    gesture: "Appui court / maintien : change immédiatement de mode, puis reste après un appui bref ou revient au mode précédent après un maintien. Appui : reste sélectionné quelle que soit la durée. Maintien : revient toujours au relâchement, même après un appui bref.",
    threshold: "Durée séparant un appui court d’un maintien. 0 utilise 300 ms ; sinon choisissez 100 à 2 000 ms. Le mode change dès l’enfoncement : ce délai sert uniquement à décider du retour au relâchement.",
    startup: "Mode activé au démarrage ou après l’envoi d’une configuration. Pour un point de départ prévisible, personnalisez ses contrôles utiles ; les contrôles sur Conserver utilisent initialement les réglages classiques.",
    modeName: "Nom affiché sur le FM-1 pour identifier ce mode, 8 caractères ASCII maximum.",
    controlName: "Nom affiché sur le FM-1 pour ce contrôle dans ce mode, 8 caractères ASCII maximum. Vide : l’écran utilise le numéro CC. Pour une touche ou un bouton, le nom est affiché à l’appui.",
    pickup: "MASTER est un potentiomètre avec une position physique. Il attend que cette position rejoigne la valeur du logiciel avant d’envoyer, pour éviter un saut. Sans feedback, la cible initiale est 64. L’accélération concerne les encodeurs à crans, pas ce potentiomètre.",
    delay: "Temps d’attente avant cette étape, en millisecondes (1 000 ms = 1 seconde). Les délais s’additionnent : 30 secondes maximum pour toute la macro."
};
function Help({label,text}: {label:string;text:string}) {
    const id=useId();
    return <details className="field-help"><summary aria-label={`Aide : ${label}`} aria-describedby={id}>?</summary><div id={id} className="help-bubble">{text}</div></details>;
}
function Select({label,value,options,onChange,disabled=false,help}: {label:string;value:number;options:string[];onChange:(n:number)=>void;disabled?:boolean;help?:string}) {
    const id=useId();
    return <div className="field"><div className="field-heading"><label htmlFor={id}>{label}</label>{help&&<Help label={label} text={help}/>}</div><select id={id} aria-label={label} value={value} disabled={disabled} onChange={e=>onChange(Number(e.target.value))}>{options.map((s,i)=><option key={i} value={i}>{s}</option>)}</select></div>;
}
function NumberField({label,value,onChange,max=127,help}: {label:string;value:number;onChange:(n:number)=>void;max?:number;help?:string}) {
    const id=useId();
    return <div className="field"><div className="field-heading"><label htmlFor={id}>{label}</label>{help&&<Help label={label} text={help}/>}</div><input id={id} aria-label={label} type="number" min="0" max={max} value={value} onChange={e=>onChange(e.target.valueAsNumber)}/></div>;
}
function Guide() {
    return <div className="guide"><h2>Aide · comprendre les réglages</h2><p>Les boutons ? près des réglages donnent une explication rapide : survolez-les ou cliquez dessus. Au clavier, utilisez Tab puis Entrée pour les ouvrir.</p>
        <article><h3>Commencer simplement</h3><ol><li>Lisez la configuration du FM-1 pour partir de ses réglages actuels.</li><li>Choisissez une banque, puis le CC et le canal attendus par votre logiciel (ou utilisez son apprentissage MIDI).</li><li>Pour un premier essai, choisissez Absolu, accélération Désactivée et interpolation 0 ms. Vous pourrez ensuite essayer Douce et 200 ms pour comparer.</li><li>Cliquez sur Envoyer la configuration pour appliquer vos changements. Exporter JSON garde une copie sur l’ordinateur.</li></ol></article>
        <article><h3>Accélération et interpolation : deux effets différents</h3><p><strong>Accélération = vitesse de variation.</strong> Tourner vite fait parcourir une plus grande plage de valeurs. Désactivez-la pour garder un contrôle précis à chaque cran.</p><p><strong>Interpolation = durée de transition.</strong> Exemple : pour passer de 20 à 80 avec 500 ms, le FM-1 envoie des valeurs intermédiaires pendant environ une demi-seconde, si vous cessez de tourner. À 0 ms, le changement est immédiat.</p><p>Ces deux options concernent uniquement le mode Absolu. Une interpolation longue peut donner une sensation de retard.</p></article>
        <article><h3>Le vocabulaire des encodeurs</h3>{([['CC',HELP.cc],['Canal',HELP.channel],['Mode absolu ou relatif',HELP.mode],['Accélération',HELP.acceleration],['Interpolation',HELP.ramp],['Feedback',HELP.feedback]]).map(([title,text])=><div key={title}><h4>{title}</h4><p>{text}</p></div>)}</article>
        <article><h3>Boutons, macros, banques et profils</h3><p>Une banque A–D est un groupe de quatre encodeurs et de commandes. Un profil conserve l’ensemble des banques, actions et macros.</p><p>CC pilote un paramètre ; Note envoie une note MIDI ; Program Change choisit un programme avec un numéro de 0 à 127 (certains logiciels l’affichent de 1 à 128).</p><p>{HELP.behavior}</p><p>{HELP.led}</p><p>Une macro est une suite de messages déclenchée par une touche ou un bouton auquel vous affectez l’action Macro. {HELP.delay} Elle contient au maximum huit étapes ; une nouvelle macro remplace la précédente.</p><p>Sauvegarder un profil conserve le brouillon dans un emplacement sans l’activer. Charger le prépare dans l’éditeur ; Envoyer l’active sur le FM-1. Les actions Banque, Profil et Macro utilisent les numéros 0 à 3 pour les quatre choix affichés.</p></article>
    </div>;
}
function NameField({label,value,onChange,max=8,help}: {label:string;value:string;onChange:(s:string)=>void;max?:number;help?:string}) {
    const id=useId();
    return <div className="field"><div className="field-heading"><label htmlFor={id}>{label}</label>{help&&<Help label={label} text={help}/>}</div><input id={id} aria-label={label} value={value} maxLength={max} pattern={`[ -~]{0,${max}}`} onChange={e=>onChange(e.target.value)}/></div>;
}
function ChoiceField({label,value,options,onChange,help}: {label:string;value:number;options:{label:string;value:number}[];onChange:(n:number)=>void;help:string}) {
    const id=useId();
    return <div className="field"><div className="field-heading"><label htmlFor={id}>{label}</label><Help label={label} text={help}/></div><select id={id} aria-label={label} value={value} onChange={e=>onChange(Number(e.target.value))}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></div>;
}
function EncoderOptions({value,onChange,suffix}: {value:{acceleration:number;ramp:number;ignoreFeedback:number};onChange:(key:"acceleration"|"ramp"|"ignoreFeedback",v:number)=>void;suffix:string}) {
    return <><Select help={HELP.acceleration} label={`Accélération ${suffix}`} value={value.acceleration} options={["Rapide (CTL-1)","Désactivée","Douce"]} onChange={v=>onChange("acceleration",v)}/><NumberField help={HELP.ramp} label={`Interpolation ${suffix} (ms)`} value={value.ramp} max={2000} onChange={v=>onChange("ramp",v)}/><Select help={HELP.feedback} label={`Feedback ${suffix}`} value={value.ignoreFeedback} options={["Suivre et arrêter la rampe","Ignorer"]} onChange={v=>onChange("ignoreFeedback",v)}/><small>Accélération et interpolation : format absolu uniquement.</small></>;
}
const WHITE_KEYS=[0,2,4,6,7,9,11,12,14,16,18,19,21,23,24,26];
function InstrumentPreview({value,selected,choose}: {value:Instruments;selected:number;choose:(index:number)=>void}) {
    const chosen=selected>=0?(value.entries[selected].name||`T${selected+2}`):"CHOISIR";
    return <svg className="instrument-preview" viewBox="0 0 240 240" role="img" aria-label="Aperçu de l’écran Instruments sur deux octaves">
        <rect width="240" height="240" fill="#fbf8f1"/>
        <rect width="240" height="32" fill="#1e2b5a"/>
        <text x="6" y="23" fontSize="14" fontWeight="bold" fill="#fff">INSTRU</text>
        <text x="158" y="25" textAnchor="middle" fontSize="23" fontWeight="bold" fill="#d9a21b">{chosen}</text>
        {[0,1].map(octave=>{
            const y=octave?140:36;
            return <g key={octave}>
                <rect x="6" y={y-1} width="228" height="100" rx="3" fill="#ddd4c2"/>
                {[false,true].flatMap(black=>WHITE_KEYS.slice(0,7).map((local,w)=>{
                    if(black&&(w===6||WHITE_KEYS[w+1]!==local+2))return null;
                    const key=octave*12+local+(black?1:0),x=8+w*32+(black?24:0),center=x+(black?8:16),active=key>0&&key===selected+1;
                    const text=key?(value.entries[key-1].name||"-"):"M";
                    return <g key={key} role={key?"button":undefined} tabIndex={key?0:undefined} aria-label={key?`Éditer le nom T${key+1}`:"Maintien T1"} onClick={()=>key&&choose(key-1)} onKeyDown={e=>{if(key&&(e.key==="Enter"||e.key===" ")){e.preventDefault();choose(key-1);}}}>
                        <rect x={x} y={y} width={black?16:31} height={black?90:98} rx="2" fill={!key?"#d9a21b":active?"#e5482e":black?"#1e2b5a":"#fffdf8"}/>
                        {key?text.split("").map((letter,j)=><text key={j} x={center} y={y+16+j*18} textAnchor="middle" fontSize="15" fontWeight="bold" fill={active||black?"#fff":"#1e2b5a"}>{letter}</text>):<text x={center} y={y+58} textAnchor="middle" fontSize="23" fontWeight="bold">M</text>}
                    </g>;
                }))}
            </g>;
        })}
    </svg>;
}
function App() {
    const [instrument,setInstrument]=useState(-1);
    const [expressionKey,setExpressionKey]=useState(0);
    const [pressureKey,setPressureKey]=useState(0);
    const [mode,setMode]=useState(0), [modeInput,setModeInput]=useState(0), [selector,setSelector]=useState(0);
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
            <div className="actions"><button id="read" disabled={busy||!client} onClick={read}>Lire depuis le FM-1</button><button id="send" className="primary" disabled={busy||!client} onClick={send}>Envoyer la configuration</button><button disabled={busy} onClick={exportFile}>Exporter JSON</button><label className="file">Importer JSON<input aria-label="Importer JSON" type="file" accept=".json,application/json" disabled={busy} onChange={ev=>{const f=ev.target.files?.[0];ev.target.value="";if(!f)return;if(f.size>JSON_MAX_BYTES){setStatus("Fichier trop volumineux (256 Kio).");return;}task(async()=>{setPending(parse(await f.text()));setStatus("Fichier vérifié : confirmez le remplacement du brouillon.");});}}/></label></div>
            {pending&&<aside><p>Remplacer le brouillon par « {pending.name||"Sans nom"} » ? Les changements non exportés seront perdus. L'appareil sera modifié uniquement après Envoyer.</p><button disabled={busy} onClick={()=>{setConfig(pending);setPending(null);setDirty(true);setStatus("Brouillon remplacé. Envoyez-le pour l'activer.");}}>Remplacer le brouillon</button><button onClick={()=>setPending(null)}>Annuler</button></aside>}
        </section>
        <nav aria-label="Réglages">{["Instruments","Modes","Expression","Pression","Encodeurs","Boutons et touches","Macros","Profils","Aide"].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
        {tab==="Aide"&&<section aria-label="Aide de l’éditeur"><Guide/></section>}
        <fieldset disabled={busy} className="workspace" hidden={tab==="Aide"}>
        {tab==="Instruments"&&<><h2>Sélection d’instrument</h2><p>Maintenez la touche la plus à gauche avec le petit doigt, puis choisissez l’instrument avec une autre touche. Un seul CC est envoyé à l’appui, avec une valeur par instrument. Les contrôles gardent leurs affectations.</p>
        <div className="row"><Select label="Sélection d’instrument" value={config.instruments.enabled} options={["Désactivée","Activée"]} help="La touche physique 1 devient le modificateur global. L’aide s’ouvre immédiatement ; relâcher restaure l’écran et les actions précédentes." onChange={v=>update(c=>{c.instruments.enabled=v;})}/><Select label="Canal de sélection" value={config.instruments.channel} options={CHANNELS} help={HELP.channel} onChange={v=>update(c=>{c.instruments.channel=v;})}/><NumberField label="CC commun de sélection" value={config.instruments.cc} max={119} help="Même canal et CC dans les deux sens : le FM-1 envoie la valeur de l’instrument et reçoit celle renvoyée par Loopy. Réservez ce couple canal/CC à la sélection. Le retour ne sera pas retransmis." onChange={v=>update(c=>{c.instruments.cc=v;})}/></div>
        <p>Retour Loopy : renvoyez vers le FM-1 ce même CC, sur le même canal, avec la valeur de l’instrument choisi. La sélection et l’affichage se mettent à jour sans nouvel envoi MIDI. Hors maintien, le nom apparaît brièvement ; pendant le maintien, le bandeau et la touche suivent le choix reçu.</p>
        <div className="instrument-layout"><div><InstrumentPreview value={config.instruments} selected={instrument} choose={index=>{
            setInstrument(index);document.querySelector<HTMLInputElement>(`[aria-label="Nom T${index+2}"]`)?.focus();
        }}/><small>T1 / M = maintien. Toutes les autres touches sont disponibles. Deux octaves, une par rangée, avec les noms agrandis dans les touches. La ligne du haut indique le dernier choix. T25–T27 restent utilisables et éditables, mais ne figurent pas dans ce dessin.</small></div>
        <div><p>Nommez directement chaque touche, jusqu’à 5 caractères ASCII. Les valeurs sont déjà attribuées : 1 à 26 par défaut. Un nom vide reste sélectionnable. Les anciennes configurations conservent leurs valeurs ; leurs noms sont abrégés à 5 caractères.</p>
        <div className="instrument-name-grid">{config.instruments.entries.map((entry,i)=><div key={i} onFocus={()=>setInstrument(i)} className={instrument===i?"instrument-name active":"instrument-name"}>
            <NameField label={`Nom T${i+2}`} max={5} value={entry.name} onChange={v=>update(c=>{c.instruments.entries[i].name=v;})}/><small>Valeur CC : {entry.value}</small>
        </div>)}</div></div></div>
        {config.instruments.enabled&&<p>La sélection est prioritaire sur les autres actions du clavier pendant le maintien. {config.modes.selectors[0].mode||config.switches.some((s,i)=>i%41===0&&s.type!==0)||config.modes.bindings.some(row=>![0,1].includes(row[8].kind))?"Attention : l’affectation existante de la touche 1 sera remplacée par le maintien de sélection.":""} Les sélecteurs et actions des autres touches sont temporairement remplacés pendant le choix.</p>}
        </>}
        {tab==="Pression"&&<><h2>Mesure de pression du clavier</h2>
        <p>La référence stable donne une valeur liée à la pression maintenue, indépendamment de la vélocité de la frappe. Elle concerne l’aftertouch classique et les affectations Expression, sur les 20 touches analogiques du FM-1.</p>
        <div className="row"><Select label="Mesure de pression" value={config.pressure.mode} options={["Référence stable par touche","Pression supplémentaire après l’appui — ancien calcul"]} onChange={v=>update(c=>{c.pressure.mode=v;})}/></div>
        {config.pressure.mode===0&&<><div className="row">
        <NumberField label="Seuil de pression (0–126)" value={config.pressure.threshold} max={126} help="Zone ignorée en bas de plage pour limiter les variations involontaires." onChange={v=>update(c=>{c.pressure.threshold=v;})}/>
        <NumberField label="Sensibilité de pression (%)" value={config.pressure.sensitivity} max={200} help="10–200 %, 100 % par défaut. Une valeur élevée atteint plus vite la pression maximale." onChange={v=>update(c=>{c.pressure.sensitivity=v;})}/>
        <Select label="Courbe du capteur" value={config.pressure.curve} options={["Linéaire","Douce","Dure"]} onChange={v=>update(c=>{c.pressure.curve=v;})}/>
        <NumberField label="Lissage du capteur (ms)" value={config.pressure.smoothing} max={1000} help="30 ms par défaut ; atténue les pics d’attaque. 0 ms donne la mesure immédiate. Une valeur plus grande retarde la réponse." onChange={v=>update(c=>{c.pressure.smoothing=v;})}/></div>
        <article><h3>Références par touche — prototype</h3><p>Les bornes proposées (appui léger 896, appui ferme 530) sont des points de départ, pas une calibration de ton appareil. Aucun apprentissage pendant la frappe. Pour essayer quelques touches : ouvre la page Touch sur le FM-1 et relève la valeur ADC à appui léger puis ferme, une seule touche à la fois, après stabilisation. La valeur diminue quand tu presses davantage. Les deux champs à 0 reprennent les bornes proposées.</p>
        <div className="row"><Select label="Touche à régler" value={pressureKey} options={Array.from({length:20},(_,i)=>`Touche ${i+1}`)} onChange={setPressureKey}/>
        <NumberField label="Référence appui léger (ADC)" value={config.pressure.keys[pressureKey].light} max={1023} onChange={v=>update(c=>{c.pressure.keys[pressureKey].light=v;})}/>
        <NumberField label="Référence appui ferme (ADC)" value={config.pressure.keys[pressureKey].firm} max={1023} onChange={v=>update(c=>{c.pressure.keys[pressureKey].firm=v;})}/></div><p>Une référence personnalisée exige : ferme supérieure à 185, léger au moins 8 points au-dessus de ferme. L’essai réel permettra d’ajuster ces bornes. Le lissage de la mesure s’ajoute à celui de la destination Expression.</p></article></>}
        {config.pressure.mode===1&&<p>Le calcul historique prend la pression au début de l’appui comme référence et mesure ce qui est ajouté ensuite. Une frappe déjà forte peut donc produire peu d’aftertouch. Les réglages de sensibilité historiques restent sur la page Touch du FM-1 ; les réglages stables ci-dessus ne s’appliquent pas à ce calcul.</p>}
        </>}
        {tab==="Expression"&&<><h2>Touches expressives</h2>
        <p>Un appui peut activer un effet, puis la pression en doser l’intensité, sans jouer de note. Ces affectations fonctionnent sur toutes les pages du FM-1, y compris le séquenceur. Activez les modes pour les utiliser ; les sélecteurs de mode et la sélection d’instrument restent prioritaires.</p>
        <div className="row"><Select label="Mode expressif à éditer" value={mode} options={Array.from({length:8},(_,i)=>`${i+1} ${config.modes.names[i]}`)} onChange={setMode}/><Select label="Touche expressive" value={expressionKey} options={Array.from({length:27},(_,i)=>`Touche ${i+1}`)} onChange={setExpressionKey}/></div>
        {!config.modes.enabled&&<p>Les modes sont désactivés. Activez-les dans l’onglet Modes pour utiliser ces affectations.</p>}
        {(()=>{
            const b=config.expression[mode][expressionKey];
            const patch=(key:keyof Expression,v:number)=>update(c=>{c.expression[mode][expressionKey][key]=v;});
            return <><Select label="Affectation expressive" value={b.policy} options={["Conserver l’affectation expressive précédente","Reprendre les actions ordinaires","Personnaliser les gestes","Désactiver cette touche"]} onChange={v=>update(c=>{c.expression[mode][expressionKey]=v===2?{...expressionBindingDefaults(),policy:2}:{...expressionBindingDefaults(),...Object.fromEntries(Object.keys(expressionBindingDefaults()).map(k=>[k,0])),policy:v};})}/>
            {b.policy===2&&<>
            <button onClick={()=>update(c=>{c.expression[mode][expressionKey]={...expressionBindingDefaults(),policy:2,action:1,number:20,pressure:1,pressureNumber:21};})}>Exemple : effet CC20 + intensité CC21</button>
            <article><h3>Appui et relâchement</h3><div className="row"><Select label="Action à l’appui" value={b.action} options={["Aucune — pression seule","CC","Note","Program Change"]} onChange={v=>update(c=>{Object.assign(c.expression[mode][expressionKey],{action:v,number:0,on:127,toggle:0});})}/>
            {b.action!==0&&<><Select label="Canal de l’appui" value={b.channel} options={CHANNELS} onChange={v=>patch("channel",v)}/><NumberField label="Numéro de l’appui" value={b.number} max={b.action===1?119:127} onChange={v=>patch("number",v)}/></>}</div>
            {[1,2].includes(b.action)&&<><div className="row"><Select label="Geste de l’appui" value={b.toggle} options={["Momentané — actif tant que tenu","Bascule — second appui pour arrêter"]} onChange={v=>patch("toggle",v)}/><Select label="Valeur / vélocité de l’appui" value={b.velocity} options={["Fixe","Vélocité mesurée"]} onChange={v=>patch("velocity",v)}/><NumberField label="Valeur fixe à l’appui" value={b.on} onChange={v=>patch("on",v)}/><NumberField label="Valeur au relâchement / vélocité Note Off" value={b.off} onChange={v=>patch("off",v)}/></div>
            {b.velocity===1&&<div className="row"><NumberField label="Vélocité : début de plage" value={b.velMin} onChange={v=>patch("velMin",v)}/><NumberField label="Vélocité : fin de plage" value={b.velMax} onChange={v=>patch("velMax",v)}/><Select label="Courbe de vélocité" value={b.velCurve} options={["Linéaire","Douce","Dure"]} onChange={v=>patch("velCurve",v)}/></div>}</>}
            </article><article><h3>Pression continue</h3><div className="row"><Select label="Destination de la pression" value={b.pressure} options={["Aucune","CC","Aftertouch polyphonique","Pression de canal","Pitch bend"]} onChange={v=>update(c=>{Object.assign(c.expression[mode][expressionKey],{pressure:v,pressureNumber:0,releaseValue:v===4?64:0});})}/>
            {b.pressure!==0&&<><Select label="Canal de la pression" value={b.pressureChannel} options={CHANNELS} onChange={v=>patch("pressureChannel",v)}/>{[1,2].includes(b.pressure)&&<NumberField label={b.pressure===1?"CC de pression":"Note de l’aftertouch"} value={b.pressureNumber} max={b.pressure===1?119:127} onChange={v=>patch("pressureNumber",v)}/>}</>}</div>
            {b.pressure!==0&&<><div className="row"><NumberField label="Valeur sans pression" value={b.minimum} onChange={v=>patch("minimum",v)}/><NumberField label="Valeur à pression maximale" value={b.maximum} onChange={v=>patch("maximum",v)}/><Select label="Courbe de pression" value={b.curve} options={["Linéaire","Douce","Dure"]} onChange={v=>patch("curve",v)}/><NumberField label="Lissage de pression (ms)" value={b.smoothing} max={2000} onChange={v=>patch("smoothing",v)}/></div>
            <p>Inversez les deux valeurs pour inverser le geste. Le pitch bend utilise cette plage 0–127, convertie en MIDI 14 bits ; 64 est le centre. Cela ne mesure pas un mouvement latéral. Plusieurs touches sur le même canal partagent les CC, la pression de canal et le pitch bend.</p>
            <div className="row"><Select label="Pression au relâchement" value={b.release} options={["Retour immédiat","Retour progressif","Conserver la dernière valeur"]} onChange={v=>patch("release",v)}/>{b.release!==2&&<NumberField label="Valeur de retour" value={b.releaseValue} onChange={v=>patch("releaseValue",v)}/ >}{b.release===1&&<NumberField label="Durée du retour (ms)" value={b.returnTime} max={5000} onChange={v=>patch("returnTime",v)}/>}</div></>}
            </article><p>Appui et pression utilisent des destinations indépendantes. Pour une réverbération, activez l’effet à la main et affectez seulement la pression à son envoi : le relâchement coupe l’envoi et préserve la traîne. Les touches sans capteur analogique n’envoient pas de pression ; sans mesure de vélocité disponible, la vélocité générale sert de repli. Aucun MPE automatique.</p>
            </>}
            </>;
        })()}
        </>}
        {tab==="Modes"&&<><h2>Huit modes</h2><p>Un mode applique uniquement ses affectations explicites. « Conserver » garde la dernière affectation. Les banques A–D restent le socle des commandes sans affectation de mode. Les noms utilisent les caractères ASCII.</p>
        <div className="row"><Select help="Active les huit modes. Désactivé : seuls les réglages classiques des banques A–D sont utilisés." label="Système de modes" value={config.modes.enabled} options={["Désactivé — banques classiques","Activé"]} onChange={v=>update(c=>{c.modes.enabled=v;})}/><Select help={HELP.startup} label="Mode au démarrage" value={config.modes.startup} options={Array.from({length:8},(_,i)=>`${i+1} ${config.modes.names[i]}`)} onChange={v=>update(c=>{c.modes.startup=v;})}/><NumberField help={HELP.threshold} label="Seuil du maintien (ms ; 0 = 300)" value={config.modes.hold} max={2000} onChange={v=>update(c=>{c.modes.hold=v;})}/></div>
        <article><h3>Sélecteurs de mode</h3><p>Les sélecteurs restent accessibles dans tous les modes ; leur LED indique le mode actif. HOME et REC restent réservés. Le changement est immédiat dès l’enfoncement.</p><div className="row"><Select help={HELP.selector} label="Touche de sélection" value={selector} options={[...Array.from({length:27},(_,i)=>`Touche ${i+1}`),...BUTTONS]} onChange={setSelector}/><Select help={HELP.selector} label="Mode sélectionné" value={config.modes.selectors[selector].mode} disabled={[33,38].includes(selector)} options={["Aucun",...Array.from({length:8},(_,i)=>`${i+1} ${config.modes.names[i]}`)]} onChange={v=>update(c=>{c.modes.selectors[selector].mode=v;})}/><Select help={HELP.gesture} label="Geste du sélecteur" value={config.modes.selectors[selector].behavior} options={["Appui — reste actif","Maintien — retour au relâchement","Appui court / maintien"]} onChange={v=>update(c=>{c.modes.selectors[selector].behavior=v;})}/></div></article>
        <article className="mode-settings"><h3>Affectations par mode</h3><div className="row"><Select help="Choisit le mode dont vous modifiez le brouillon ; ce choix seul ne change pas le mode actif sur le FM-1." label="Mode à éditer" value={mode} options={Array.from({length:8},(_,i)=>`${i+1} ${config.modes.names[i]}`)} onChange={setMode}/><NameField help={HELP.modeName} label="Nom du mode" value={config.modes.names[mode]} onChange={v=>update(c=>{c.modes.names[mode]=v;})}/><Select help="Choisit le contrôle physique dont vous préparez les réglages dans ce mode. SELECT rotation est distinct de son bouton." label="Contrôle du mode" value={modeInput} options={[...MODE_CONTROLS,...Array.from({length:27},(_,i)=>`Touche ${i+1}`),...BUTTONS]} onChange={setModeInput}/></div>
        {(()=>{
            const b=config.modes.bindings[mode][modeInput];
            const patch=(key:keyof ModeBinding,v:number|string)=>update(c=>{(c.modes.bindings[mode][modeInput] as any)[key]=v;});
            const custom=![0,1,9].includes(b.kind), continuous=modeInput<8, reserved=[41,46].includes(modeInput);
            const policy=custom?2:b.kind;
            const policies=[{label:"Conserver le réglage précédent",value:0},{label:"Personnaliser dans ce mode",value:2},{label:"Reprendre le réglage classique",value:1},{label:"Désactiver ce contrôle",value:9}].filter(p=>!reserved||p.value===0||p.value===1);
            return <><ChoiceField label="Affectation du mode" value={policy} options={policies} help={HELP.assignment} onChange={v=>patch("kind",v)}/>
            {policy===0&&<p>Ce mode laisse le contrôle tel qu’il était : nom, CC, canal et autres options sont conservés ensemble.</p>}
            {policy===1&&<p>{modeInput<4?"Ce knob reprend les réglages de la banque classique A–D active.":modeInput<7?"Cet encodeur reprend sa fonction habituelle : SELECT navigue entre les banques, ALGORITHM choisit le canal, PRESET choisit le programme.":"Le contrôle reprend son réglage classique, indépendant des affectations personnalisées des modes."}</p>}
            {policy===9&&<p>Le contrôle ne déclenche aucune action dans ce mode.</p>}
            {custom&&<><div className="row"><NameField label="Nom du contrôle dans ce mode" help={HELP.controlName} value={b.name} onChange={v=>patch("name",v)}/>
            {continuous ? <Select label="Format MIDI du mode" help={HELP.mode} value={b.kind-2} options={modeInput===7?["Absolu (0–127)"]:["Absolu (0–127)","Relatif offset 64","Relatif complément à deux"]} onChange={v=>patch("kind",v+2)}/> : <ChoiceField label="Action du contrôle dans ce mode" value={b.kind} options={[2,5,6,7,8,10].map(kind=>({label:kind===2?"CC":MODE_TYPES[kind],value:kind}))} help="Même choix qu’en configuration classique : CC ou Note momentané/toggle, Program Change, macro, banque classique ou profil. Les numéros de banque, macro et profil vont de 0 à 3." onChange={v=>update(c=>{Object.assign(c.modes.bindings[mode][modeInput],{kind:v,number:0,on:127,toggle:0});})}/>}
            <NumberField help={[7,8,10].includes(b.kind)?"Numéro de l’emplacement, de 0 à 3.":HELP.cc} label={[7,8,10].includes(b.kind)?"Emplacement (0–3)":"Numéro MIDI du mode"} value={b.number} max={[7,8,10].includes(b.kind)?3:[2,3,4].includes(b.kind)?119:127} onChange={v=>patch("number",v)}/><Select help={HELP.channel} label="Canal du mode" value={b.channel} options={CHANNELS} onChange={v=>patch("channel",v)}/></div>
            {modeInput<7&&<div className="row"><EncoderOptions value={b} suffix="du mode" onChange={(key,v)=>patch(key,v)}/></div>}
            {modeInput===7&&<><Select label="Feedback du mode" help={HELP.feedback} value={b.ignoreFeedback} options={["Suivre la valeur reçue","Ignorer"]} onChange={v=>patch("ignoreFeedback",v)}/><div className="field-heading"><span>Rattrapage de MASTER</span><Help label="Rattrapage de MASTER" text={HELP.pickup}/></div><p>{HELP.pickup}</p></>}
            {!continuous&&<div className="row"><NumberField help="Valeur CC ou vélocité Note envoyée à l’enfoncement (Note : 1–127)." label="Valeur d’appui du mode" value={b.on} onChange={v=>patch("on",v)}/><NumberField help="Pour une action CC momentanée, valeur envoyée au relâchement. Une Note utilise un Note Off." label="Valeur de relâchement du mode" value={b.off} onChange={v=>patch("off",v)}/><Select help={HELP.behavior} label="Comportement de l’action du mode" value={b.toggle} disabled={![2,5].includes(b.kind)} options={["Momentané","Toggle"]} onChange={v=>patch("toggle",v)}/><Select help={HELP.led} label="LED du contrôle du mode" value={b.led} options={["Automatique","Éteinte","Allumée","Feedback MIDI"]} onChange={v=>patch("led",v)}/></div>}
            <p>{continuous?"Les valeurs absolues démarrent à 64. Les mêmes réglages qu’en configuration classique sont disponibles ici ; Conserver préserve aussi ces réglages.":"Les notes et CC momentanés sont relâchés sur leur destination d’origine, même après un changement de mode."}</p></>}
            </>;
        })()}</article>
        <p>Les changements de mode n’envoient aucun MIDI à eux seuls. Les mouvements et valeurs MIDI ne sont pas annulés au retour d’un maintien. Le dernier sélecteur maintenu prend priorité ; le relâcher révèle les sélecteurs encore maintenus. Une sélection permanente modifie le socle, puis les maintiens encore actifs s’y superposent.</p><p>Le firmware sauvegarde la configuration compressée. Si elle dépasse la capacité de stockage, l’envoi échoue et la configuration active est conservée. Gardez une copie JSON avant l’envoi.</p></>}
        {tab==="Encodeurs"&&<><h2>Banque {"ABCD"[config.bank]} · 4 encodeurs</h2><p>Les modes relatifs envoient le mouvement ; la position provient du feedback du logiciel.</p><div className="cards">{config.encoders.slice(eindex,eindex+4).map((e,k)=>{
            const patch=(key:keyof Encoder,v:string|number)=>update(c=>{(c.encoders[eindex+k] as any)[key]=v;});
            return <article key={k}><h3>Encodeur {k+1}</h3><NameField label={`Nom ${k+1}`} value={e.name} onChange={v=>patch("name",v)}/><div className="row"><NumberField help={HELP.cc} label={`CC ${k+1}`} value={e.cc} max={119} onChange={v=>patch("cc",v)}/><Select help={HELP.channel} label={`Canal ${k+1}`} value={e.channel} options={CHANNELS} onChange={v=>patch("channel",v)}/></div><Select help={HELP.mode} label={`Mode ${k+1}`} value={e.mode} options={["Absolu","Relatif offset 64","Relatif complément à deux"]} onChange={v=>patch("mode",v)}/><EncoderOptions value={e} suffix={String(k+1)} onChange={(key,v)=>patch(key,v)}/></article>;
        })}</div></>}
        {tab==="Boutons et touches"&&<><h2>Actions · banque {"ABCD"[config.bank]}</h2><p>HOME et REC restent réservés. SELECT change de banque par défaut ; vous pouvez aussi assigner une touche à une banque ou à un profil.</p><Select label="Commande physique" value={selected} options={[...Array.from({length:27},(_,i)=>`Touche ${i+1}`),...BUTTONS]} onChange={setSelected}/><article><h3>{selected<27?`Touche ${selected+1}`:BUTTONS[selected-27]} {reserved&&"· réservée"}</h3><div className="row"><NameField label="Nom de l'action" value={binding.name} onChange={v=>update(c=>{c.switches[sindex].name=v;})}/><Select label="Action" disabled={reserved} value={binding.type} options={TYPES} onChange={v=>update(c=>{const s=c.switches[sindex];s.type=v;s.number=0;s.toggle=0;s.on=127;})}/><Select help={HELP.channel} label="Canal de l'action" value={binding.channel} options={CHANNELS} onChange={v=>update(c=>{c.switches[sindex].channel=v;})}/></div>
        <div className="row"><NumberField label={binding.type===4?"Macro (0–3)":binding.type===5?"Banque (0=A, 3=D)":binding.type===6?"Profil (0–3)":"Numéro MIDI"} value={binding.number} max={[4,5,6].includes(binding.type)?3:binding.type===1?119:127} onChange={v=>update(c=>{c.switches[sindex].number=v;})}/><NumberField label="Valeur / vélocité appui" value={binding.on} onChange={v=>update(c=>{c.switches[sindex].on=v;})}/><NumberField label="Valeur CC relâchement" value={binding.off} onChange={v=>update(c=>{c.switches[sindex].off=v;})}/><Select help={HELP.behavior} label="Comportement" value={binding.toggle} disabled={![1,2].includes(binding.type)} options={["Momentané","Toggle"]} onChange={v=>update(c=>{c.switches[sindex].toggle=v;})}/><Select help={HELP.led} label="LED" value={binding.led} options={["Automatique","Éteinte","Allumée","Feedback MIDI"]} onChange={v=>update(c=>{c.switches[sindex].led=v;})}/></div><p>Program Change : numéro 0–127, envoyé à l'appui. Note : un Note Off est envoyé au relâchement, ou au second appui en toggle. Le nom est affiché lors de l'appui.</p></article></>}
        {tab==="Macros"&&<><h2>Macros MIDI</h2><p>4 macros de 8 étapes maximum, 30 secondes au total. Une nouvelle macro remplace la précédente et libère ses notes. Les notes encore actives sont arrêtées à la fin ; REC arrête aussi la macro.</p><div className="row"><Select label="Macro" value={macro} options={["1","2","3","4"]} onChange={setMacro}/><NameField label="Nom de la macro" value={config.macros[macro].name} onChange={v=>update(c=>{c.macros[macro].name=v;})}/></div>{config.macros[macro].steps.map((s,i)=><article key={i}><h3>Étape {i+1}</h3><div className="row"><NumberField help={HELP.delay} label={`Délai ${i+1} (ms)`} max={10000} value={s.delay} onChange={v=>update(c=>{c.macros[macro].steps[i].delay=v;})}/><Select label={`Message ${i+1}`} value={s.type} options={["CC","Note On","Note Off","Program Change"]} onChange={v=>update(c=>{c.macros[macro].steps[i].type=v;c.macros[macro].steps[i].number=0;})}/><Select help={HELP.channel} label={`Canal étape ${i+1}`} value={s.channel} options={CHANNELS} onChange={v=>update(c=>{c.macros[macro].steps[i].channel=v;})}/><NumberField label={`Numéro ${i+1}`} max={s.type===0?119:127} value={s.number} onChange={v=>update(c=>{c.macros[macro].steps[i].number=v;})}/><NumberField label={`Valeur ${i+1}`} value={s.value} onChange={v=>update(c=>{c.macros[macro].steps[i].value=v;})}/><button onClick={()=>update(c=>{c.macros[macro].steps.splice(i,1);})}>Supprimer</button></div></article>)}<button disabled={config.macros[macro].steps.length>=8} onClick={()=>update(c=>{c.macros[macro].steps.push({delay:0,type:0,channel:0,number:20,value:127});})}>Ajouter une étape</button></>}
        {tab==="Profils"&&<><h2>Quatre profils sur le FM-1</h2><p>Chaque emplacement garde les banques, actions, macros et options. Sauvegarder copie le brouillon dans un emplacement sans l'activer. Charger prépare un brouillon ; Envoyer l'active. Une action physique « Profil » permet ensuite de le rappeler directement.</p><div className="cards">{[1,2,3,4].map(i=><article key={i}><h3>Profil {i}</h3><p>{slots.includes(i)?"Enregistré":"Vide ou non connecté"}</p><button disabled={!client} onClick={()=>slot(i,true)}>Sauvegarder le brouillon {i}</button><button disabled={!client||!slots.includes(i)} onClick={()=>slot(i,false)}>Charger le profil {i}</button></article>)}</div></>}
        </fieldset><footer>Testez dans l'émulateur avant tout déploiement. Aucun flashage depuis cet éditeur. Les noms utilisent les caractères ASCII imprimables.</footer>
    </main>;
}
createRoot(document.getElementById("root")!).render(<App/>);
