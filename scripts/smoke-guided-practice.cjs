const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const BASE=process.env.BASE||'http://localhost:3111';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(BASE).hostname))throw Error('Local server required');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});let n=0;
 const check=(name,value)=>{assert.ok(value,name);n++;console.log('PASS '+name);};
 try{
  const c=await browser.newContext({timezoneId:'America/Chicago',viewport:{width:390,height:844}});
  await c.addInitScript(()=>{window.permissionRequests=0;function FakeNotification(){};FakeNotification.permission='default';FakeNotification.requestPermission=async()=>{window.permissionRequests++;return 'denied';};window.Notification=FakeNotification;});
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.clock.install({time:new Date('2026-12-21T11:00:00-06:00')});
  await p.goto(BASE+'/today');const guide=p.getByRole('region',{name:'Guided practice and timers',exact:true});await guide.waitFor();
  check('notification permission is never requested on load',await p.evaluate(()=>window.permissionRequests===0));
  await p.getByRole('button',{name:'Add this routine to my daily actions',exact:true}).click();
  await guide.getByRole('button',{name:'Begin practice',exact:true}).click();
  check('first step gives specific instruction',(await guide.innerText()).includes('Let breathing remain natural'));
  await guide.getByRole('spinbutton',{name:'Step duration in seconds',exact:true}).fill('5');
  await guide.getByRole('button',{name:'Set duration',exact:true}).click();
  await guide.getByRole('button',{name:'Start timer',exact:true}).click();
  await p.clock.fastForward(2000);
  await guide.getByRole('button',{name:'Pause timer',exact:true}).click();
  const paused=await guide.getByLabel('Time remaining',{exact:true}).innerText();
  await p.clock.fastForward(10000);
  check('pause freezes countdown',paused===await guide.getByLabel('Time remaining',{exact:true}).innerText());
  await p.reload();await guide.waitFor();
  check('paused timer survives reload',await guide.getByRole('button',{name:'Resume timer',exact:true}).isVisible());
  await guide.getByRole('button',{name:'Resume timer',exact:true}).click();await p.clock.fastForward(6000);
  check('expiry gives explicit completion cue',(await guide.innerText()).includes('Step timer finished'));
  check('expiry does not advance or auto-complete',(await guide.innerText()).includes('Step 1 of 4')&&await p.locator('[aria-label^="Practice checklist for"] input:checked').count()===0);
  await guide.getByRole('button',{name:'Next step',exact:true}).click();
  check('next step is ready',(await guide.innerText()).includes('Choose an anchor')&&await guide.getByRole('button',{name:'Start timer',exact:true}).isVisible());
  await guide.getByRole('button',{name:'Reset step',exact:true}).click();
  check('reset uses proposed step duration',(await guide.getByRole('spinbutton',{name:'Step duration in seconds',exact:true}).inputValue())==='15');
  await guide.getByRole('button',{name:'Stop practice',exact:true}).click();
  for(const id of ['prayer','shikantaza','exercise','self-talk']){
   await guide.getByRole('combobox',{name:'Guided practice',exact:true}).selectOption(id);await guide.getByRole('button',{name:'Begin practice',exact:true}).click();
   check(id+' has guided steps',(await guide.innerText()).includes('Step 1 of'));
   await guide.getByRole('button',{name:'Stop practice',exact:true}).click();
  }
  // The whole-routine block is a disclosure now: expanded, it was over half of
  // Today's height on a phone, every day, whether or not anyone was practising.
  // Idempotent on purpose — `.click()` on an open <summary> would close it, and
  // the reload inside this loop resets an uncontrolled <details> to closed.
  const openRoutine = async () => {
   const d = guide.locator('details[aria-label="Whole daily sessions"]');
   if (!(await d.evaluate((e) => e.open))) await guide.getByText('Follow your whole routine',{exact:true}).click();
  };
  await openRoutine();
  await guide.getByRole('combobox',{name:'Midday sitting practice',exact:true}).selectOption('prayer');
  for(const period of ['morning','midday','evening']){
   await openRoutine();
   await guide.getByRole('button',{name:`Start ${period} session`,exact:true}).click();
   check(period+' starts whole session timer with one press',await guide.getByRole('button',{name:'Pause timer',exact:true}).isVisible());
   await guide.getByRole('button',{name:'Pause timer',exact:true}).click();
   await p.reload();await guide.waitFor();await openRoutine();
   check(period+' session survives reload',await guide.getByRole('button',{name:'Resume timer',exact:true}).isVisible());
   await guide.getByRole('button',{name:'Skip this practice',exact:true}).click();
   check(period+' skip reaches next practice without completing action',await p.locator('[aria-label^="Practice checklist for"] input:checked').count()===0&&(await guide.innerText()).includes('nothing was marked complete'));
   if(period==='midday')check('midday uses chosen prayer rather than stacking sitting practices',(await guide.innerText()).includes('Give thanks')===false&&(await guide.innerText()).includes('Arrive'));
   await guide.getByRole('button',{name:'Stop practice',exact:true}).click();
  }
  await guide.getByText('Daily reminder settings',{exact:true}).click();
  await guide.getByLabel('Morning reminder time',{exact:true}).fill('06:00');await guide.getByLabel('Midday reminder time',{exact:true}).fill('12:00');await guide.getByLabel('Evening reminder time',{exact:true}).fill('20:30');
  await guide.getByLabel('Reminder time zone',{exact:true}).fill('America/Chicago');await guide.getByRole('button',{name:'Save time zone',exact:true}).click();await guide.getByRole('checkbox',{name:'Daily in-app reminders',exact:true}).check();
  await p.reload();await guide.waitFor();await guide.getByText('Daily reminder settings',{exact:true}).click();
  check('reminder settings persist',(await guide.getByLabel('Evening reminder time',{exact:true}).inputValue())==='20:30'&&await guide.getByRole('checkbox',{name:'Daily in-app reminders',exact:true}).isChecked());
  await p.clock.setSystemTime(new Date('2026-12-21T11:59:50-06:00'));await p.clock.fastForward(15000);
  check('noon reminder appears in selected time zone',await guide.getByText('Midday practice',{exact:true}).isVisible());
  await guide.getByRole('button',{name:'Snooze 10 minutes',exact:true}).click();
  check('snooze hides prompt',!(await guide.getByText('Midday practice',{exact:true}).isVisible()));
  await p.clock.fastForward(601000);check('snoozed reminder returns',await guide.getByText('Midday practice',{exact:true}).isVisible());
  await guide.getByRole('button',{name:'Dismiss today',exact:true}).click();await p.reload();await guide.waitFor();
  check('dismiss survives reload',!(await guide.getByText('Midday practice',{exact:true}).isVisible()));
  await guide.getByText('Daily reminder settings',{exact:true}).click();await guide.getByRole('button',{name:'Enable optional browser alerts',exact:true}).click();
  check('denied browser permission keeps in-app prompts',(await guide.innerText()).includes('In-app prompts still work')&&await p.evaluate(()=>window.permissionRequests===1));
  check('closed-app limits are visible',(await guide.innerText()).includes('cannot ring with the app closed'));
  await guide.getByRole('button',{name:'Begin practice',exact:true}).click();
  await p.evaluate(()=>{const key='lifeos.guided-practice.v1:local';localStorage.removeItem(key);window.dispatchEvent(new CustomEvent('lifeos-guided-reset',{detail:key}));});
  check('account reset stops guidance and reminders',await guide.getByRole('button',{name:'Begin practice',exact:true}).isEnabled()&&!(await guide.getByRole('checkbox',{name:'Daily in-app reminders',exact:true}).isChecked()));
  check('no mobile horizontal overflow' ,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  check('no runtime page errors',errors.length===0);
  console.log(n+'/'+n+' PASS');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
