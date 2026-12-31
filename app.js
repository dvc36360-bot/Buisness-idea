import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm';

const SUPABASE_URL = 'https://hbkkyigdgtkxhcqnzzqy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_AFqHrtZzxuA-iW-RRohjkg_t5U_0MJf';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (id) => document.getElementById(id);
const screens = ['welcome-screen','auth-screen','game-screen'];
let authMode = 'signup', installPrompt = null, currentUser = null;
let businesses = [], activeBusinessId = null, actionBusy = false;

function showScreen(id) { screens.forEach(screen => $(screen).classList.toggle('hidden', screen !== id)); }
function setMessage(message, error = false) { $('auth-message').textContent = message; $('auth-message').style.color = error ? '#ffb3a8' : 'var(--accent)'; }
function usernameEmail(username) { return username.trim().toLowerCase() + '@accounts.worldbiz.invalid'; }
function showAuth() {
  authMode = 'signup'; $('auth-title').textContent = 'Create your account';
  $('auth-description').textContent = 'Your own account keeps your businesses and progress safe across devices.';
  $('country-wrap').classList.remove('hidden'); $('country').required = true;
  $('password').autocomplete = 'new-password'; $('auth-submit').innerHTML = 'Create account <span>→</span>';
  $('switch-copy').textContent = 'Already have an account?'; $('switch-auth').textContent = 'Sign in';
  setMessage(''); showScreen('auth-screen');
}
function switchMode() {
  authMode = authMode === 'signup' ? 'signin' : 'signup';
  const signup = authMode === 'signup';
  $('auth-title').textContent = signup ? 'Create your account' : 'Welcome back';
  $('auth-description').textContent = signup ? 'Your own account keeps your businesses and progress safe across devices.' : 'Sign in to continue where you left off.';
  $('country-wrap').classList.toggle('hidden', !signup); $('country').required = signup;
  $('password').autocomplete = signup ? 'new-password' : 'current-password';
  $('auth-submit').innerHTML = signup ? 'Create account <span>→</span>' : 'Sign in <span>→</span>';
  $('switch-copy').textContent = signup ? 'Already have an account?' : 'New to WorldBiz?';
  $('switch-auth').textContent = signup ? 'Sign in' : 'Create account'; setMessage('');
}
function money(value) { return new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR',maximumFractionDigits:0}).format(Number(value || 0)); }
function statsMarkup(b) {
  return [['Cash',money(b.cash)],['Stock',b.stock+' units'],['Customers',b.customers],['Employees',b.employees],['Reputation',b.reputation+'/100'],['Stress',b.stress+'/100']].map(([label,value]) => {
    const item=document.createElement('div'); item.className='stat';
    const small=document.createElement('small'); small.textContent=label;
    const strong=document.createElement('strong'); strong.textContent=value; item.append(small,strong); return item;
  });
}
async function loadBusinesses() {
  $('save-status-text').textContent = 'Loading your saved progress…';
  const {data,error}=await supabase.from('player_businesses').select('*').eq('owner_id',currentUser.id).order('created_at',{ascending:true});
  if(error){$('save-status-text').textContent='Could not load progress: '+error.message;return;}
  businesses=data||[]; renderBusinesses();
  $('save-status-text').textContent='Connected — progress is saved online.';
}
function renderBusinesses() {
  const list=$('business-list'); list.replaceChildren();
  if(!businesses.length){const empty=document.createElement('div');empty.className='empty-state';empty.textContent='You have not started a business yet. Create your first business to begin your WorldBiz journey.';list.append(empty);return;}
  for(const b of businesses){
    const card=document.createElement('button');card.type='button';card.className='business-card business-card-button';
    const title=document.createElement('h3');title.textContent=b.business_name;
    const type=document.createElement('div');type.className='business-type';type.textContent=b.business_type;
    const level=document.createElement('div');level.className='level-line';
    const tag=document.createElement('span');tag.className='level-tag';tag.textContent='LEVEL '+b.level;
    const xp=document.createElement('span');xp.textContent=b.experience+' XP';level.append(tag,xp);
    const stats=document.createElement('div');stats.className='stats';stats.append(...statsMarkup(b));
    const hint=document.createElement('p');hint.className='card-hint';hint.textContent='Open business →';
    card.append(title,type,level,stats,hint);card.addEventListener('click',()=>openBusiness(b.id));list.append(card);
  }
}
function openBusiness(id) {
  activeBusinessId=id; const b=businesses.find(x=>x.id===id); if(!b)return;
  $('detail-name').textContent=b.business_name; $('detail-type').textContent=b.business_type;
  $('detail-level').textContent='LEVEL '+b.level; $('detail-stats').replaceChildren(...statsMarkup(b));
  const cost=300*Number(b.level);
  $('upgrade-cost').textContent='R'+cost+' · '+(100*Number(b.level))+' XP required';
  $('business-list').classList.add('hidden'); $('business-detail').classList.remove('hidden');
  $('game-message').textContent=''; $('business-lesson').textContent=lessonFor(b);
}
function lessonFor(b) {
  if(b.stress>=70)return 'Your team is under pressure. Hiring staff can reduce stress, but wages and cash must be managed.';
  if(b.stock===0)return 'You are out of stock. A business cannot make product sales without inventory.';
  if(b.cash<250)return 'Cash is limited. Think carefully before spending on advertising or employees.';
  if(b.level===1)return 'Start small: buy stock, make sales and build enough experience to grow.';
  if(b.level<5)return 'As your business grows, balance stock, customers, staff and reputation.';
  return 'Higher levels bring more complicated decisions. Watch cash flow, reputation and stress together.';
}
async function performAction(kind) {
  if(actionBusy)return;
  const b=businesses.find(x=>x.id===activeBusinessId); if(!b)return;
  const next={...b}; let message='', xp=0;
  if(kind==='restock'){
    if(Number(b.cash)<50){message='Not enough cash. You need R50.';}
    else {next.cash=Number(b.cash)-50;next.stock=Number(b.stock)+5;next.stress=Math.min(100,Number(b.stress)+1);xp=5;message='Bought 5 stock units for R50.';}
  } else if(kind==='sell'){
    if(Number(b.stock)<1){message='No stock available. Buy stock before making a sale.';}
    else {next.stock=Number(b.stock)-1;next.cash=Number(b.cash)+30;next.customers=Number(b.customers)+1;next.reputation=Math.min(100,Number(b.reputation)+1);next.stress=Math.min(100,Number(b.stress)+1);xp=10;message='Sale completed! You earned R30.';}
  } else if(kind==='advertise'){
    if(Number(b.cash)<100){message='Not enough cash. Advertising costs R100.';}
    else {next.cash=Number(b.cash)-100;next.reputation=Math.min(100,Number(b.reputation)+5);next.stress=Math.min(100,Number(b.stress)+4);xp=15;message='Campaign launched. Reputation increased by 5.';}
  } else if(kind==='hire'){
    if(Number(b.cash)<250){message='Not enough cash. Hiring costs R250.';}
    else {next.cash=Number(b.cash)-250;next.employees=Number(b.employees)+1;next.stress=Math.max(0,Number(b.stress)-10);xp=20;message='Employee hired. Stress reduced by 10.';}
  } else if(kind==='upgrade'){
    const xpNeeded=100*Number(b.level),cost=300*Number(b.level);
    if(Number(b.level)>=100){message='You have reached the current maximum level.';}
    else if(Number(b.experience)<xpNeeded){message='You need '+xpNeeded+' XP to unlock this level.';}
    else if(Number(b.cash)<cost){message='You need '+money(cost)+' to upgrade.';}
    else {next.level=Number(b.level)+1;next.experience=Number(b.experience)-xpNeeded;next.cash=Number(b.cash)-cost;next.stress=Math.min(100,Number(b.stress)+8);message='Business upgraded to Level '+next.level+'!';}
  }
  if(message && next.cash===b.cash && next.stock===b.stock && next.employees===b.employees && next.level===b.level && next.experience===b.experience){$('game-message').textContent=message;return;}
  next.experience=Number(next.experience)+xp;
  actionBusy=true; $('game-message').textContent='Saving your decision…';
  document.querySelectorAll('.game-action').forEach(button=>button.disabled=true);
  const {data,error}=await supabase.from('player_businesses').update({
    cash:next.cash,stock:next.stock,customers:next.customers,employees:next.employees,
    reputation:next.reputation,stress:next.stress,level:next.level,experience:next.experience,updated_at:new Date().toISOString()
  }).eq('id',b.id).eq('owner_id',currentUser.id).select('*').single();
  actionBusy=false; document.querySelectorAll('.game-action').forEach(button=>button.disabled=false);
  if(error){$('game-message').textContent='Could not save action: '+error.message;return;}
  businesses=businesses.map(x=>x.id===b.id?data:x); renderBusinesses(); openBusiness(b.id);
  $('game-message').textContent=message+' +'+xp+' XP';
  $('business-lesson').textContent=lessonFor(data);
}
async function enterGame(user) {
  currentUser=user;
  const profile=await supabase.from('player_profiles').select('display_name,username,country').eq('id',user.id).maybeSingle();
  const name=profile.data?.username||profile.data?.display_name||user.user_metadata?.username||'Player';
  $('player-name').textContent=name;$('welcome-name').textContent=name;showScreen('game-screen');await loadBusinesses();
}
async function checkSession(){const {data:{session}}=await supabase.auth.getSession();if(session?.user)await enterGame(session.user);}
$('install-choice').addEventListener('click',async()=>{
  if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true){showAuth();return;}
  if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;showAuth();}
  else{$('install-note').textContent='If no install prompt appears, use your browser menu and choose “Install app” or “Add to Home screen”.';showAuth();}
});
$('browser-choice').addEventListener('click',event=>{event.preventDefault();showAuth();history.replaceState(null,'',location.pathname);});
$('back-welcome').addEventListener('click',event=>{event.preventDefault();showScreen('welcome-screen');history.replaceState(null,'',location.pathname);});
$('switch-auth').addEventListener('click',switchMode);
$('auth-form').addEventListener('submit',async event=>{
  event.preventDefault();const username=$('username').value.trim(),email=usernameEmail(username),password=$('password').value,country=$('country').value;
  $('auth-submit').disabled=true;$('auth-submit').textContent=authMode==='signup'?'Creating account…':'Signing in…';setMessage('');
  try{
    if(!/^[a-zA-Z0-9_]{3,20}$/.test(username))throw new Error('Username must be 3–20 characters and use only letters, numbers or underscores.');
    if(authMode==='signup'){
      if(!country)throw new Error('Please choose your starting country.');
      const {data,error}=await supabase.auth.signUp({email,password,options:{data:{display_name:username,username:username.toLowerCase(),country}}});
      if(error)throw error;
      if(data.session?.user)await enterGame(data.session.user);
      else setMessage('Account created, but automatic login needs email confirmation disabled in Supabase Auth.');
    }else{
      const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;await enterGame(data.user);
    }
  }catch(error){const raw=error.message||'Something went wrong. Please try again.';setMessage(/already registered|duplicate key|unique constraint/i.test(raw)?'Username already taken. Please choose another one.':raw,true);}
  finally{$('auth-submit').disabled=false;$('auth-submit').innerHTML=authMode==='signup'?'Create account <span>→</span>':'Sign in <span>→</span>';}
});
$('new-business').addEventListener('click',()=>$('business-dialog').showModal());
$('cancel-business').addEventListener('click',()=>$('business-dialog').close());
$('back-businesses').addEventListener('click',()=>{$('business-detail').classList.add('hidden');$('business-list').classList.remove('hidden');activeBusinessId=null;});
$('action-restock').addEventListener('click',()=>performAction('restock'));
$('action-sell').addEventListener('click',()=>performAction('sell'));
$('action-advertise').addEventListener('click',()=>performAction('advertise'));
$('action-hire').addEventListener('click',()=>performAction('hire'));
$('action-upgrade').addEventListener('click',()=>performAction('upgrade'));
$('business-form').addEventListener('submit',async event=>{
  event.preventDefault();const businessName=$('business-name').value.trim(),businessType=$('business-type').value.trim();if(!businessName||!businessType||!currentUser)return;
  const button=$('business-form').querySelector('[type="submit"]');button.disabled=true;button.textContent='Saving…';
  const {error}=await supabase.from('player_businesses').insert({owner_id:currentUser.id,business_name:businessName,business_type:businessType});
  button.disabled=false;button.textContent='Create business';
  if(error){$('save-status-text').textContent='Could not save: '+error.message;return;}
  $('business-dialog').close();$('business-form').reset();await loadBusinesses();
});
$('sign-out').addEventListener('click',async()=>{await supabase.auth.signOut();currentUser=null;businesses=[];activeBusinessId=null;showScreen('welcome-screen');});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
window.addEventListener('appinstalled',()=>{installPrompt=null;$('install-note').textContent='WorldBiz is installed on this device.';});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
supabase.auth.onAuthStateChange((_event,session)=>{if(session?.user&&!currentUser)enterGame(session.user);});
checkSession();
