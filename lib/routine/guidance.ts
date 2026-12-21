/** Proposed microsteps, not clinically validated doses. Source evidence stays in guide.ts. */
import { METHODS } from "./guide";
export interface GuidedStep { title: string; instruction: string; seconds: number; methodId?: string }
export interface GuidedProgram { id: string; title?: string; steps: GuidedStep[] }
const step = (title:string,instruction:string,seconds:number):GuidedStep => ({title,instruction,seconds});
export const PROGRAMS: GuidedProgram[] = [
 {id:"meditation",steps:[step("Settle","Sit comfortably with support. Let breathing remain natural.",30),step("Choose an anchor","Choose breath, surrounding sounds or contact with your chair.",15),step("Notice and return","Notice wandering. Gently return to your anchor without criticism. An empty mind is not the goal.",300),step("Reorient","Notice the room and decide one reasonable next action.",20)]},
 {id:"breathing",steps:[step("Check comfort","Sit safely. If breathing practice feels uncomfortable, stop or choose another practice.",15),step("Breathe gently","Breathe quietly and naturally. A slightly longer exhale is optional if comfortable. No forced deep breaths, hyperventilation or breath holds.",60),step("Return to ordinary breathing","Stop if dizzy, breathless or distressed. This does not replace airway treatment.",20),step("Choose an action","Return to one useful action.",15)]},
 {id:"shikantaza",steps:[step("Take your seat","Sit upright on a chair or cushion, supported and comfortable.",30),step("Allow the breath","Keep eyes softly open and lowered. Breathe naturally without controlling the breath.",15),step("Just sit","Remain alert without choosing a special object, chasing thoughts or suppressing them. When absorbed in thought, return to sitting and posture.",300),step("Finish gently","Notice your surroundings before moving. Learn more with a qualified Soto Zen teacher.",20)]},
 {id:"silence",steps:[step("Make space","Put aside phone, audio and reading. Sit or stand comfortably.",15),step("Be quiet","Notice ordinary sounds and surroundings. If rumination intensifies, use an external sensory anchor, take a walk or stop.",180),step("Reorient","Choose whether to continue your day or take one useful action.",20)]},
 {id:"prayer",steps:[step("Arrive","Settle quietly in your own faith tradition.",15),step("Give thanks","Name something you appreciate, without forcing a positive feeling.",45),step("Name concerns","Express your concerns honestly.",60),step("Pray for others","Offer care and intercession for others while respecting your boundaries.",60),step("Listen and act","Allow a short silence and choose one compassionate action. Thoughts and feelings need not be treated as divine messages.",45)]},
 {id:"self-talk",steps:[step("Speak realistically","Use your name and say: this is difficult; what is the next reasonable action? A mirror is optional. Avoid appearance scrutiny.",20),step("Answer concretely","Name one small action you can actually take. Do not force grand affirmations.",20),step("Begin","Take the first small step, or plan when you will do it.",30)]},
 {id:"exercise",steps:[step("Choose suitable movement","Choose a manageable walk, your existing exercise plan, or recovery. Do not use a timer as a reason to exceed your capacity.",30),step("Move at your level","Walk at a comfortable pace or follow your suitable exercise plan. Pause or shorten this proposed starting timer whenever needed. Avoid hard training every day.",300),step("Recover","Slow down, notice how you feel, and allow recovery. Strength work and progression need an appropriate plan for your capacity.",30)]},
 {id:"compassion",steps:[step("Notice suffering","Acknowledge difficulty in yourself or someone else without dismissing it.",30),step("Respond kindly","Offer a realistic kind response. Compassion does not require self-sacrifice.",30),step("Choose care","Do one helpful action, or decide when to do it, with appropriate boundaries.",60)]},
 {id:"reappraisal",steps:[step("Name facts","Separate what you observed from what you inferred.",45),step("Name your interpretation","Notice the story you are telling about the facts.",45),step("Consider an alternative","Find another plausible interpretation. Do not explain away real danger or unmet needs.",45),step("Choose an action","Choose a useful next action.",30)]},
 {id:"daylight",steps:[step("Check daylight","If it is still dark, wait until daylight. Use ordinary eye and skin protection.",15),step("Step outside if suitable","Spend some comfortable time outdoors when practical. Never look directly at the sun. This timer is a planning suggestion, not a proven light dose.",120),step("Choose direction","Name one reasonable next action for your morning.",30)]},
 {id:"sleep",steps:[step("Reflect briefly","Notice what helped and what was difficult today.",60),step("Choose tomorrow's next action","Write one reasonable next action; leave the rest for tomorrow.",45),step("Prepare","Put out what you need tomorrow and make your space ready for sleep.",60),step("Wind down","Lower stimulation and allow adequate sleep opportunity. Do not shorten sleep to fit more practice.",120)]},
];
export const SITTING_CHOICES = ["meditation", "shikantaza", "prayer", "silence"] as const;
export const DAILY_SESSIONS = [
 {id:"morning",title:"Morning session",methods:["daylight","self-talk","exercise"]},
 {id:"midday",title:"Midday session",methods:["breathing","meditation","compassion"]},
 {id:"evening",title:"Evening session",methods:["reappraisal","silence","sleep"]},
];
export function dailyProgram(period:string, sitting="meditation"):GuidedProgram|undefined {
 const plan=DAILY_SESSIONS.find(p=>p.id===period);
 if(!plan||!SITTING_CHOICES.some(id=>id===sitting))return undefined;
 const methods=plan.methods.map(id=>period==="midday"&&id==="meditation"?sitting:id);
 return {id:`daily-${period}-${sitting}`,title:plan.title,steps:methods.flatMap(id=>PROGRAMS.find(p=>p.id===id)!.steps.map(s=>({...s,methodId:id})))};
}
export function programFor(id:string) {
 const single=PROGRAMS.find(p=>p.id===id);if(single)return single;
 const match=/^daily-(morning|midday|evening)-(meditation|shikantaza|prayer|silence)$/.exec(id);
 return match?dailyProgram(match[1],match[2]):undefined;
}
export function methodFor(id:string) { return METHODS.find(m=>m.id===id); }
