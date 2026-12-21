import { programFor, SITTING_CHOICES } from "./guidance";
import { isDayKey } from "@/lib/reviews/dates";
export type TimerPhase = "ready"|"running"|"paused"|"elapsed"|"finished";
export interface PracticeSession { id:string; programId:string; index:number; phase:TimerPhase; remainingMs:number; deadline?:number; day:string; iteration:number; announced?:string }
export interface ReminderSettings { enabled:boolean; morning:string; midday:string; evening:string; timezone:string; browserAlerts:boolean }
export interface GuidedModel { version:1; sittingChoice?:string; session?:PracticeSession; reminders:ReminderSettings; dismissed:string[]; notified:string[]; snoozes:Record<string,number> }
export function defaults():GuidedModel { return {version:1,reminders:{enabled:false,morning:"08:00",midday:"13:00",evening:"20:00",timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC",browserAlerts:false},dismissed:[],notified:[],snoozes:{}}; }
export function remaining(s:PracticeSession,now:number) { return s.phase==="running" ? Math.max(0,(s.deadline??now)-now) : s.remainingMs; }
export function begin(programId:string,day:string,now:number):PracticeSession {const p=programFor(programId);if(!p)throw Error("Unknown practice");return {id:String(now),programId,index:0,phase:"ready",remainingMs:p.steps[0].seconds*1000,day,iteration:0};}
export function play(s:PracticeSession,now:number):PracticeSession { return s.phase==="running"||s.phase==="finished"||s.phase==="elapsed"?s:{...s,phase:"running",deadline:now+s.remainingMs}; }
export function pause(s:PracticeSession,now:number):PracticeSession {const ms=remaining(s,now);return {...s,remainingMs:ms,deadline:undefined,phase:ms===0?"elapsed":"paused"};}
export function advance(s:PracticeSession):PracticeSession { const p=programFor(s.programId)!;const i=s.index+1;return i>=p.steps.length?{...s,phase:"finished",remainingMs:0,deadline:undefined}:{...s,index:i,phase:"ready",remainingMs:p.steps[i].seconds*1000,deadline:undefined}; }
export function resetStep(s:PracticeSession):PracticeSession {return {...s,phase:"ready",remainingMs:programFor(s.programId)!.steps[s.index].seconds*1000,deadline:undefined,iteration:s.iteration+1,announced:undefined};}
export function validTime(s:unknown):s is string {return typeof s==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);}
export function validZone(s:unknown):s is string {if(typeof s!=="string")return false;try{new Intl.DateTimeFormat("en",{timeZone:s}).format();return true;}catch{return false;}}
export function parseModel(raw:string|null):GuidedModel {
 const base=defaults();if(!raw)return base;
 try{const v=JSON.parse(raw);if(!v||v.version!==1)return base;const r=v.reminders??{};base.sittingChoice=SITTING_CHOICES.includes(v.sittingChoice)?v.sittingChoice:"meditation";
 base.reminders={enabled:r.enabled===true,morning:validTime(r.morning)?r.morning:base.reminders.morning,midday:validTime(r.midday)?r.midday:base.reminders.midday,evening:validTime(r.evening)?r.evening:base.reminders.evening,timezone:validZone(r.timezone)?r.timezone:base.reminders.timezone,browserAlerts:r.browserAlerts===true};
 for(const field of ["dismissed","notified"] as const)base[field]=Array.isArray(v[field])?v[field].filter((x:unknown)=>typeof x==="string"&&x.length<100).slice(-30):[];
 if(v.snoozes&&typeof v.snoozes==="object")for(const [key,n] of Object.entries(v.snoozes).slice(-30))if(typeof n==="number"&&Number.isFinite(n)&&key.length<100)base.snoozes[key]=n;
 const s=v.session;const p=programFor(s?.programId);
 if(s&&p&&typeof s.id==="string"&&s.id.length<50&&Number.isInteger(s.index)&&s.index>=0&&s.index<p.steps.length&&["ready","running","paused","elapsed","finished"].includes(s.phase)&&Number.isFinite(s.remainingMs)&&s.remainingMs>=0&&s.remainingMs<=7200000&&isDayKey(s.day)) {
 base.session={id:s.id,programId:p.id,index:s.index,phase:s.phase,remainingMs:s.remainingMs,day:s.day,iteration:Number.isInteger(s.iteration)?Math.max(0,s.iteration):0,deadline:typeof s.deadline==="number"&&Number.isFinite(s.deadline)?s.deadline:undefined,announced:typeof s.announced==="string"?s.announced:undefined};
 if(s.phase==="running"&&base.session.deadline===undefined)base.session.phase="paused";
 }return base;}catch{return base;}
}
export function clockAt(now:number,timezone:string) { const parts=new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(now));const get=(key:string)=>parts.find(p=>p.type===key)?.value??"00";return {day:`${get("year")}-${get("month")}-${get("day")}`,minute:Number(get("hour"))*60+Number(get("minute"))}; }
export function dueReminder(model:GuidedModel,now:number) {
 if(!model.reminders.enabled)return null;const clock=clockAt(now,model.reminders.timezone);
 const due=(["morning","midday","evening"] as const).map(period=>{const [h,m]=model.reminders[period].split(":").map(Number);return {period,minute:h*60+m,key:`${clock.day}:${period}`};}).filter(r=>clock.minute>=r.minute&&clock.minute-r.minute<60&&!model.dismissed.includes(r.key)&&(model.snoozes[r.key]??0)<=now);
 return due.sort((a,b)=>b.minute-a.minute)[0]??null;
}
export function storageKey(email:string|null) {return `lifeos.guided-practice.v1:${email?encodeURIComponent(email.toLowerCase()):"local"}`;}

/** Account-data deletion also removes this account's device-only practice state. */
export function clearGuidedSettings(email:string|null){
 if(typeof window==='undefined')return;
 const key=storageKey(email);
 try{window.localStorage.removeItem(key);if(typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('lifeos-guided-reset',{detail:key}));}catch{/* Existing storage diagnostics handle unavailable storage. */}
}
