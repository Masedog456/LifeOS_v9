import { begin,play,pause,remaining,advance,resetStep,parseModel,defaults,dueReminder,clockAt,storageKey,validTime,clearGuidedSettings } from './session';
import { PROGRAMS,methodFor,dailyProgram,SITTING_CHOICES } from './guidance';
export function runGuidedSessionSelfTests(){
 const results:{name:string;pass:boolean;detail:string}[]=[];
 const check=(name:string,pass:boolean)=>results.push({name,pass,detail:pass?'ok':'failed'});
 const start=Date.parse('2026-12-21T12:00:00Z');
 let s=begin('meditation','2026-12-21',start);s={...s,remainingMs:60000};s=play(s,start);
 check('background elapsed derives from deadline',remaining(s,start+45000)===15000);
 const restored=parseModel(JSON.stringify({...defaults(),session:s})).session!;
 check('reload retains running deadline',remaining(restored,start+50000)===10000);
 s=pause(s,start+20000);check('pause freezes remaining duration',remaining(s,start+500000)===40000);
 s=play(s,start+500000);check('resume uses remaining duration',remaining(s,start+510000)===30000);
 check('elapsed timer clamps at zero',remaining(s,start+999999)===0);
 const next=advance(s);check('next step is ready, never auto-running',next.phase==='ready'&&next.index===1&&next.deadline===undefined);
 let end=next;for(let i=0;i<PROGRAMS[0].steps.length;i++)if(end.phase!=='finished')end=advance(end);
 check('last step finishes guidance without touching checklist',end.phase==='finished');
 check('reset restores proposed step duration',resetStep(s).remainingMs===30000&&resetStep(s).phase==='ready');
 check('reset permits a new finish cue',resetStep(s).iteration===s.iteration+1);
 check('corrupt storage degrades safely',!parseModel('not json').session&&!parseModel('not json').reminders.enabled);
 check('unknown programs discarded',!parseModel(JSON.stringify({...defaults(),session:{...s,programId:'unknown'}})).session);
 check('invalid step discarded',!parseModel(JSON.stringify({...defaults(),session:{...s,index:999}})).session);
 check('missing running deadline pauses',parseModel(JSON.stringify({...defaults(),session:{...s,deadline:undefined}})).session?.phase==='paused');
 check('oversize duration discarded',!parseModel(JSON.stringify({...defaults(),session:{...s,remainingMs:999999999}})).session);
 check('per-account storage scope',storageKey('a@example.test')!==storageKey('b@example.test')&&storageKey(null)!==storageKey('a@example.test'));
 // Use the test runner's in-memory browser store; never a real user profile.
 const originalWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
 if(!originalWindow){const values=new Map<string,string>();Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:{setItem:(k:string,v:string)=>values.set(k,v),getItem:(k:string)=>values.get(k)??null,removeItem:(k:string)=>values.delete(k)}}});}
 try{const win=(globalThis as unknown as {window:{localStorage:Storage}}).window;const a=storageKey('scope-a@example.test'),b=storageKey('scope-b@example.test');win.localStorage.setItem(a,'a');win.localStorage.setItem(b,'b');clearGuidedSettings('scope-a@example.test');check('account wipe removes only the matching practice state',win.localStorage.getItem(a)===null&&win.localStorage.getItem(b)==='b');win.localStorage.removeItem(b);}finally{if(!originalWindow)Reflect.deleteProperty(globalThis,'window');}
 check('email casing does not fork settings',storageKey('A@example.test')===storageKey('a@example.test'));
 check('time validation rejects malformed values',validTime('06:00')&&!validTime('24:00')&&!validTime('8:30'));
 const m=defaults();m.reminders={...m.reminders,enabled:true,morning:'06:00',midday:'12:00',evening:'20:30',timezone:'America/Chicago'};
 const t=Date.parse('2026-12-21T12:00:00Z');
 check('6 AM Chicago reminder matches winter UTC',dueReminder(m,t)?.period==='morning');
 check('no premature reminder',!dueReminder(m,t-60000));
 check('missed reminders do not backfill beyond an hour',!dueReminder(m,t+3600000));
 const token=dueReminder(m,t)!.key;
 check('dismissed item stays dismissed today',!dueReminder({...m,dismissed:[token]},t+60000));
 check('new day is eligible again',dueReminder({...m,dismissed:[token]},t+86400000)?.period==='morning');
 check('snooze suppresses prompt before deadline',!dueReminder({...m,snoozes:{[token]:t+600000}},t+300000));
 check('snooze returns when due',dueReminder({...m,snoozes:{[token]:t+600000}},t+600000)?.period==='morning');
 check('disabled reminders stay quiet',!dueReminder({...m,reminders:{...m.reminders,enabled:false}},t));
 check('DST uses Chicago wall time',clockAt(Date.parse('2027-03-14T11:00:00Z'),'America/Chicago').minute===360);
 check('evening time is 8:30 PM',dueReminder(m,Date.parse('2026-12-22T02:30:00Z'))?.period==='evening');
 check('every guide has evidence and usable microsteps',PROGRAMS.every(p=>methodFor(p.id)&&p.steps.length>=3&&p.steps.every(s=>s.seconds>=5&&s.instruction.length>15)));
 for(const period of ['morning','midday','evening'])for(const choice of SITTING_CHOICES){
  const program=dailyProgram(period,choice)!;
  let cursor=begin(program.id,'2026-12-21',start);
  const seen:number[]=[];
  while(cursor.phase!=='finished'){seen.push(cursor.index);cursor=advance(cursor);}
  check(period+' '+choice+' traverses every composed step exactly once',seen.length===program.steps.length&&new Set(seen).size===seen.length);
  const restored=parseModel(JSON.stringify({...defaults(),session:{...begin(program.id,'2026-12-21',start),index:program.steps.length-1}})).session;
  check(period+' '+choice+' restores final step with evidence identity',restored?.index===program.steps.length-1&&program.steps.every(s=>!!methodFor(s.methodId!)));
 }
 check('sitting alternatives replace rather than accumulate',SITTING_CHOICES.every(id=>dailyProgram('midday',id)!.steps.filter(s=>s.methodId===id).length===PROGRAMS.find(p=>p.id===id)!.steps.length));
 check('sitting choice survives reload',parseModel(JSON.stringify({...defaults(),sittingChoice:'prayer'})).sittingChoice==='prayer');
 check('unknown sitting choice falls back',parseModel(JSON.stringify({...defaults(),sittingChoice:'unknown'})).sittingChoice==='meditation');
 check('malformed composed program rejected',!dailyProgram('unknown')&&!dailyProgram('midday','unknown'));
 return {results,pass:results.every(r=>r.pass),total:results.length,passed:results.filter(r=>r.pass).length,failed:results.filter(r=>!r.pass).length,ms:0};
}
