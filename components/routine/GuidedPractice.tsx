"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useAuth } from "@/lib/authStore";
import { todayKey } from "@/lib/reviews/dates";
import { PROGRAMS, DAILY_SESSIONS, SITTING_CHOICES, dailyProgram, methodFor, programFor } from "@/lib/routine/guidance";
import { advance, begin, dueReminder, parseModel, pause, play, remaining, resetStep, storageKey, validTime, validZone, type GuidedModel } from "@/lib/routine/session";

export default function GuidedPractice() {
 const auth=useAuth();
 if(auth.loading)return null;
 const key=storageKey(auth.email);
 return <Guide key={key} storage={key}/>;
}
function Guide({storage}:{storage:string}) {
 const [model,setModel]=useState<GuidedModel>(()=>{try{return parseModel(localStorage.getItem(storage));}catch{return parseModel(null);}});
 const [selected,setSelected]=useState(model.session?.programId??"meditation");
 const sitting=model.sittingChoice??"meditation";
 const [now,setNow]=useState(()=>Date.now());
 const [saveMessage,setSaveMessage]=useState("");
 const [notice,setNotice]=useState("");
 const [sound,setSound]=useState(false);
 const audio=useRef<AudioContext|null>(null);
 const durationRef=useRef<HTMLInputElement|null>(null);
 const zoneRef=useRef<HTMLInputElement|null>(null);
 function commit(next:GuidedModel){setModel(next);try{localStorage.setItem(storage,JSON.stringify(next));setSaveMessage("Timer and reminder settings saved on this device.");}catch{setSaveMessage("Could not save these settings on this device. Keep this page open or try again when storage is available.");}}
 function tone(){if(!sound||!audio.current)return;try{const c=audio.current;void c.resume();const o=c.createOscillator(),g=c.createGain();o.type="sine";o.frequency.value=520;g.gain.setValueAtTime(0,c.currentTime);g.gain.linearRampToValueAtTime(.08,c.currentTime+.03);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.6);o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.65);}catch{/* visual cue remains */}}
 function alertBrowser(body:string){if(model.reminders.browserAlerts&&"Notification" in window&&Notification.permission==="granted"){try{new Notification("LifeOS daily practice",{body,tag:"lifeos-practice"});}catch{/* visual cue remains */}}}
 // Clock callbacks read the current model; timer and reminder transitions commit together.
 const onTick=useEffectEvent(()=>{
  const time=Date.now();setNow(time);let next=model;const messages:string[]=[];
  const active=model.session;
  if(active?.phase==="running"&&remaining(active,time)===0){const token=`${active.id}:${active.index}:${active.iteration}`;next={...next,session:{...pause(active,time),announced:token}};messages.push("Step timer finished. Continue when you are ready.");if(active.announced!==token){tone();alertBrowser("Your practice step timer has finished.");}}
  const reminder=dueReminder(next,time);
  if(reminder&&!next.notified.includes(reminder.key)){next={...next,notified:[...next.notified,reminder.key].slice(-30)};messages.push("Your daily practice reminder is ready.");tone();alertBrowser("Your daily practice is ready in LifeOS.");}
  if(next!==model)commit(next);if(messages.length)setNotice(messages.join(" "));
 });
 useEffect(()=>{const tick=()=>onTick();const initial=setTimeout(tick,0);const t=setInterval(tick,500);window.addEventListener("focus",tick);document.addEventListener("visibilitychange",tick);const onStorage=(e:StorageEvent)=>{if(e.key===storage)setModel(parseModel(e.newValue));};window.addEventListener("storage",onStorage);const onReset=(e:Event)=>{if((e as CustomEvent<string>).detail===storage){setModel(parseModel(null));setNotice("");setSound(false);void audio.current?.suspend();}};window.addEventListener("lifeos-guided-reset",onReset);return()=>{clearTimeout(initial);clearInterval(t);window.removeEventListener("focus",tick);document.removeEventListener("visibilitychange",tick);window.removeEventListener("storage",onStorage);window.removeEventListener("lifeos-guided-reset",onReset);};},[storage]);
 useEffect(()=>()=>{void audio.current?.close();},[]);
 const session=model.session;const program=session?programFor(session.programId):undefined;const method=methodFor(program?.steps[session?.index??0]?.methodId??session?.programId??selected);
 const due=dueReminder(model,now);
 const seconds=session?Math.ceil(remaining(session,now)/1000):0;
 const button="rounded-full border border-black/15 px-3 py-2 text-sm dark:border-white/20";
 return <section aria-labelledby="guided-practice-title" className="mt-4 rounded-xl bg-black/[.03] p-3 dark:bg-white/[.04]">
  <h3 id="guided-practice-title" className="font-medium">Guided practice and timers</h3>
  <p className="mt-1 text-xs">One step at a time. Suggested durations are editable planning aids, not proven optimal doses. Stop whenever you need to.</p>
  {due&&<div role="status" className="my-3 rounded-lg border p-3"><strong className="text-sm">{due.period==="morning"?"Morning routine":due.period==="midday"?"Midday practice":"Evening routine"}</strong><p className="text-xs">Open “Follow your whole routine” below to start the matching session, or use your daily checklist.</p><div className="mt-2 flex gap-2"><button className={button} onClick={()=>commit({...model,dismissed:[...model.dismissed,due.key].slice(-30)})}>Dismiss today</button><button className={button} onClick={()=>commit({...model,snoozes:{...model.snoozes,[due.key]:Date.now()+600000},notified:model.notified.filter(key=>key!==due.key)})}>Snooze 10 minutes</button></div></div>}
  {/* A disclosure, not a panel. These are SETUP controls: three session cards
      and a sitting-practice select, ~560px on a phone, and they rendered
      expanded on Today every day whether or not the person was practising —
      more than half the daily surface before any of their own commitments.
      `smoke-083` 8.6 measures exactly that: a calm day must stay shorter than
      a dense one, and a fixed-height panel breaks the relationship between how
      full a day is and how long the page is.

      Nothing is removed or disabled, and the heading keeps its words and its
      weight — it is now the toggle. It opens by itself when a routine is due,
      so a reminder is never hidden behind a click. Single practices stay
      visible below, which is what the note at the end of this block promises.
      Same idiom this component already uses for "Evidence and limits" and
      "Daily reminder settings".

      Deliberately UNCONTROLLED. `open={!!due}` reads well and is a bug: once a
      session starts, `due` goes falsy, React re-renders the element shut, and
      it closes under the person mid-practice. A disclosure the component keeps
      yanking back is worse than one extra click, so the due banner above points
      at it instead. */}
  <details className="mt-3" aria-label="Whole daily sessions">
   <summary className="cursor-pointer text-sm font-medium">Follow your whole routine</summary>
   <label className="mt-2 block text-xs">Midday sitting practice<select aria-label="Midday sitting practice" className="ml-2 rounded border bg-transparent p-2" value={sitting} onChange={e=>commit({...model,sittingChoice:e.target.value})} disabled={!!session&&session.phase!=="finished"}>{SITTING_CHOICES.map(id=><option key={id} value={id}>{methodFor(id)?.title}</option>)}</select></label>
   <div className="mt-2 grid gap-2 sm:grid-cols-3">{DAILY_SESSIONS.map(plan=>{const p=dailyProgram(plan.id,sitting)!;return <div key={plan.id} className="rounded-lg border border-black/10 p-2 dark:border-white/15"><h4 className="text-sm font-medium">{plan.title}</h4><p className="my-2 text-xs">{[...new Set(p.steps.map(s=>s.methodId))].map(id=>methodFor(id!)?.title).join(" → ")} · about {Math.ceil(p.steps.reduce((n,s)=>n+s.seconds,0)/60)} min</p><button className={button} disabled={!!session&&session.phase!=="finished"} onClick={()=>{commit({...model,session:play(begin(p.id,todayKey(),Date.now()),Date.now())});setNotice("");}}>Start {plan.id} session</button></div>;})}</div>
   <p className="mt-2 text-xs">These combinations are planning suggestions, not a tested treatment. Skip anything unsuitable; daylight can wait until sunrise. Single practices remain available below.</p>
  </details>
  <div className="mt-3 flex flex-wrap items-end gap-2"><label className="text-sm">Practice<select aria-label="Guided practice" className="ml-2 max-w-full rounded border bg-transparent p-2" value={session&&session.phase!=="finished"&&methodFor(session.programId)?session.programId:selected} disabled={!!session&&session.phase!=="finished"} onChange={e=>setSelected(e.target.value)}>{PROGRAMS.map(p=><option key={p.id} value={p.id}>{methodFor(p.id)?.title}</option>)}</select></label><button className={button} disabled={!!session&&session.phase!=="finished"} onClick={()=>{commit({...model,session:begin(selected,todayKey(),Date.now())});setNotice("");}}>Begin practice</button></div>
  {session&&program&&<div className="mt-3" aria-label="Practice step guidance">
   <p className="text-xs">{program.title??methodFor(session.programId)?.title} · Step {session.index+1} of {program.steps.length}</p>
   {session.day!==todayKey()&&<p className="text-xs">This session began on {session.day}. Checklist completion always belongs to the day you actually mark it.</p>}
   {session.phase==="finished"?<><h4 className="mt-2 font-medium">Guidance finished</h4><p className="text-sm">The timer does not mark a practice done. If you did it, mark the relevant daily checkbox yourself.</p><button className={button} onClick={()=>commit({...model,session:undefined})}>Close guidance</button></>:<>
    <p className="text-xs font-medium">{method?.title}</p><h4 className="mt-2 font-medium">{program.steps[session.index].title}</h4><p className="mt-1 text-sm leading-relaxed">{program.steps[session.index].instruction}</p>
    <p aria-label="Time remaining" className="my-3 text-3xl tabular-nums">{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</p>
    <p className="text-xs">{session.phase==="elapsed"?"Timer finished — choose when to continue.":session.phase==="running"?"Running":session.phase==="paused"?"Paused":"Ready"}</p>
    <label className="mt-2 block text-xs">Step duration (seconds)<input aria-label="Step duration in seconds" type="number" min="5" max="7200" disabled={session.phase==="running"} key={`${session.id}:${session.index}:${session.phase}:${session.iteration}`} ref={durationRef} defaultValue={Math.ceil(session.remainingMs/1000)} className="ml-2 w-24 rounded border bg-transparent p-2"/></label><button className={`${button} mt-2`} disabled={session.phase==="running"} onClick={()=>{const n=Number(durationRef.current?.value);if(Number.isInteger(n)&&n>=5&&n<=7200)commit({...model,session:{...session,remainingMs:n*1000,deadline:undefined,phase:"ready",iteration:session.iteration+1}});else setNotice("Choose a duration from 5 to 7200 seconds.");}}>Set duration</button>
    <div className="mt-3 flex flex-wrap gap-2">{session.phase==="running"?<button className={button} onClick={()=>commit({...model,session:pause(session,Date.now())})}>Pause timer</button>:session.phase!=="elapsed"&&<button className={button} onClick={()=>commit({...model,session:play(session,Date.now())})}>{session.phase==="paused"?"Resume timer":"Start timer"}</button>}<button className={button} onClick={()=>commit({...model,session:resetStep(session)})}>Reset step</button><button className={button} onClick={()=>commit({...model,session:advance(session)})}>{session.index===program.steps.length-1?"Finish guidance":"Next step"}</button>{program.title&&<button className={button} onClick={()=>{let next=advance(session);while(next.phase!=="finished"&&program.steps[next.index].methodId===program.steps[session.index].methodId)next=advance(next);commit({...model,session:next});setNotice("Practice skipped; nothing was marked complete.");}}>Skip this practice</button>}<button className={button} onClick={()=>commit({...model,session:undefined})}>Stop practice</button></div>
   </>}
  </div>}
  <label className="mt-3 flex items-center gap-2 text-xs"><input type="checkbox" checked={sound} onChange={e=>{const enabled=e.target.checked;if(enabled){try{audio.current??=new AudioContext();void audio.current.resume();setSound(true);}catch{setNotice("Sound is unavailable; visual timer cues still work.");}}else setSound(false);}}/>Gentle sound for this visit</label>
  <p role="status" aria-live="polite" className="mt-2 text-xs">{notice}</p>
  {method&&<details className="mt-3 text-xs"><summary className="cursor-pointer">Evidence and limits for this practice</summary><p className="mt-2 font-medium">{method.evidence}</p><p className="mt-1">{method.limits}</p>{method.sources.map(s=><p className="mt-2" key={s.url}><a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> · {s.status}</p>)}</details>}
  <details className="mt-4 text-sm"><summary className="cursor-pointer">Daily reminder settings</summary><p className="mt-2 text-xs">These LifeOS prompts work while Today is open. Timers catch up when you return, but cannot ring with the app closed. ChatGPT reminders have a separate schedule and can reach you when LifeOS is closed; delivery depends on your notification settings.</p>
   <label className="mt-3 flex gap-2 text-sm"><input type="checkbox" aria-label="Daily in-app reminders" checked={model.reminders.enabled} onChange={e=>commit({...model,reminders:{...model.reminders,enabled:e.target.checked}})}/>Daily in-app reminders</label>
   <div className="mt-2 flex flex-wrap gap-3">{([['morning','Morning'],['midday','Midday'],['evening','Evening']] as const).map(([key,label])=><label key={key} className="text-xs">{label}<input className="ml-2 rounded border bg-transparent p-2" type="time" aria-label={`${label} reminder time`} value={model.reminders[key]} onChange={e=>{if(validTime(e.target.value))commit({...model,reminders:{...model.reminders,[key]:e.target.value}});}}/></label>)}</div>
   <div className="mt-3 flex flex-wrap items-center gap-2"><label className="text-xs">Time zone<input aria-label="Reminder time zone" className="ml-2 w-44 rounded border bg-transparent p-2" ref={zoneRef} defaultValue={model.reminders.timezone}/></label><button className={button} onClick={()=>{const zone=zoneRef.current?.value.trim();if(validZone(zone))commit({...model,reminders:{...model.reminders,timezone:zone}});else setNotice("Enter a valid time zone, such as America/Chicago.");}}>Save time zone</button></div><p className="mt-1 text-xs">Current reminder time zone: {model.reminders.timezone}. No reminders are backfilled more than an hour late.</p>
   <button className={`${button} mt-3`} onClick={async()=>{if(!('Notification' in window)){setNotice("Browser alerts are unavailable; in-app prompts still work.");return;}try{const permission=await Notification.requestPermission();commit({...model,reminders:{...model.reminders,browserAlerts:permission==="granted"}});setNotice(permission==="granted"?"Browser alerts enabled while LifeOS is open.":"Browser alerts were not enabled. In-app prompts still work.");}catch{setNotice("Browser alerts could not be enabled; in-app prompts still work.");}}}>Enable optional browser alerts</button>
   {model.reminders.browserAlerts&&<button className={`${button} ml-2`} onClick={()=>commit({...model,reminders:{...model.reminders,browserAlerts:false}})}>Turn browser alerts off</button>}
  </details>
  <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-400">Timers and reminder settings are private to this account on this device. Checklist progress uses your existing account save/sync system. {saveMessage}</p>
 </section>;
}
