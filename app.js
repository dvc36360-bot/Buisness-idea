import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm';

const SUPABASE_URL='https://hbkkyigdgtkxhcqnzzqy.supabase.co';
const SUPABASE_KEY=["eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.","eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhia2t5aWdkZ3RreGhjcW56enF5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg2OTU2ODQsImV4cCI6MjExNDI3MTY4NH0.","ceW9SccJG-Ei9QIpYSq6e3NCqLZRigX6UuyXpQQ0QTg"].join('');
const supabase=createClient(SUPABASE_URL,SUPABASE_KEY);
const $=id=>document.getElementById(id);
const screens=['welcome-screen','auth-screen','game-screen'];
const views={businesses:'world-businesses-view',marketplace:'world-marketplace-view',meetings:'world-meetings-view',website:'world-website-view',learning:'world-learning-view'};
let authMode='signup',installPrompt=null,currentUser=null,businesses=[],activeBusinessId=null,actionBusy=false,currentMeetingId=null,messageChannel=null,meetingChannel=null,marketChannel=null,voiceChannel=null,localAudioStream=null,voiceMuted=false,peerConnections=new Map(),pendingIce=new Map();

function showScreen(id){screens.forEach(s=>$(s).classList.toggle('hidden',s!==id));}
function setMessage(message,error=false){$('auth-message').textContent=message;$('auth-message').style.color=error?'#ffb3a8':'var(--accent)';}
function usernameEmail(username){return username.trim().toLowerCase()+'@accounts.worldbiz.invalid';}
function money(v){return new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR',maximumFractionDigits:0}).format(Number(v||0));}
function safeDate(value){return new Date(value).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});}
function setView(name){
  Object.entries(views).forEach(([key,id])=>$(id).classList.toggle('hidden',key!==name));
  document.querySelectorAll('.world-nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===name));
  if(name==='marketplace'){loadMarketplace();loadOrders();}
  if(name==='meetings')loadMeetings();
  if(name==='website'){fillWebsiteBusinesses();loadWebsiteEditor();loadPublicBusinessPages();}
}
function showAuth(){
  authMode='signup';$('auth-title').textContent='Create your account';$('auth-description').textContent='Use your email to secure your account and keep your business progress safe.';
  $('username-wrap').classList.remove('hidden');$('email-wrap').classList.remove('hidden');$('country-wrap').classList.remove('hidden');
  $('username').required=true;$('email').required=true;$('country').required=true;$('password').autocomplete='new-password';$('email').autocomplete='email';$('auth-submit').innerHTML='Create account <span>→</span>';
  $('switch-copy').textContent='Already have an account?';$('switch-auth').textContent='Sign in';$('auth-note').textContent='Your email is used for account access. Choose a unique username for your player profile.';setMessage('');showScreen('auth-screen');
}
function switchMode(){
  authMode=authMode==='signup'?'signin':'signup';const signup=authMode==='signup';
  $('auth-title').textContent=signup?'Create your account':'Welcome back';$('auth-description').textContent=signup?'Use your email to secure your account and keep your business progress safe.':'Sign in with the email address linked to your WorldBiz account.';
  $('username-wrap').classList.toggle('hidden',!signup);$('country-wrap').classList.toggle('hidden',!signup);
  $('username').required=signup;$('country').required=signup;$('email').required=true;$('password').autocomplete=signup?'new-password':'current-password';$('email').autocomplete='email';
  $('auth-submit').innerHTML=signup?'Create account <span>→</span>':'Sign in <span>→</span>';$('switch-copy').textContent=signup?'Already have an account?':'New to WorldBiz?';$('switch-auth').textContent=signup?'Sign in':'Create account';
  $('auth-note').textContent=signup?'Your email is used for account access. Choose a unique username for your player profile.':'You can also use your old username here if your account was created before email sign-in was added.';setMessage('');
}
function statsMarkup(b){
  return [['Cash',money(b.cash)],['Stock',b.stock+' units'],['Customers',b.customers],['Employees',b.employees],['Reputation',b.reputation+'/100'],['Stress',b.stress+'/100']].map(([label,value])=>{
    const item=document.createElement('div');item.className='stat';const small=document.createElement('small');small.textContent=label;const strong=document.createElement('strong');strong.textContent=value;item.append(small,strong);return item;
  });
}
async function loadBusinesses(){
  $('save-status-text').textContent='Loading your saved progress…';
  const {data,error}=await supabase.from('player_businesses').select('*').eq('owner_id',currentUser.id).order('created_at',{ascending:true});
  if(error){$('save-status-text').textContent='Could not load progress: '+error.message;return;}
  businesses=data||[];renderBusinesses();fillBusinessSelectors();$('save-status-text').textContent='Connected — progress is saved online.';
}
function renderBusinesses(){
  const list=$('business-list');list.replaceChildren();
  if(!businesses.length){const empty=document.createElement('div');empty.className='empty-state';empty.textContent='You have not started a business yet. Create your first business to begin your WorldBiz journey.';list.append(empty);return;}
  for(const b of businesses){
    const card=document.createElement('button');card.type='button';card.className='business-card business-card-button';
    const title=document.createElement('h3');title.textContent=b.business_name;const type=document.createElement('div');type.className='business-type';type.textContent=b.business_type;
    const level=document.createElement('div');level.className='level-line';const tag=document.createElement('span');tag.className='level-tag';tag.textContent='LEVEL '+b.level;const xp=document.createElement('span');xp.textContent=b.experience+' XP';level.append(tag,xp);
    const stats=document.createElement('div');stats.className='stats';stats.append(...statsMarkup(b));const hint=document.createElement('p');hint.className='card-hint';hint.textContent='Open business →';card.append(title,type,level,stats,hint);card.addEventListener('click',()=>openBusiness(b.id));list.append(card);
  }
}
function openBusiness(id){
  activeBusinessId=id;const b=businesses.find(x=>x.id===id);if(!b)return;
  $('detail-name').textContent=b.business_name;$('detail-type').textContent=b.business_type+' · '+(b.country||'South Africa');$('detail-level').textContent='LEVEL '+b.level;
  $('detail-stats').replaceChildren(...statsMarkup(b));$('upgrade-cost').textContent='R'+(300*Number(b.level))+' · '+(100*Number(b.level))+' XP required';
  $('business-list').classList.add('hidden');$('business-detail').classList.remove('hidden');$('game-message').textContent='';$('business-lesson').textContent=lessonFor(b);
  const enabled=Array.isArray(b.enabled_functions)?b.enabled_functions:[];
  [['action-restock','inventory'],['action-sell','sales'],['action-advertise','marketing'],['action-hire','employees']].forEach(([id,key])=>{
    const btn=$(id);btn.disabled=!enabled.includes(key);btn.title=btn.disabled?'This function is not enabled for this business. Customize your business to enable it.':'';
  });
  $('action-upgrade').disabled=false;
}
function lessonFor(b){
  if(b.stress>=70)return 'Your team is under pressure. Hiring staff can reduce stress, but wages and cash must be managed.';
  if(b.stock===0)return 'You are out of stock. A business cannot make product sales without inventory.';
  if(b.cash<250)return 'Cash is limited. Think carefully before spending on advertising or employees.';
  if(b.level===1)return 'Start small: buy stock, make sales and build enough experience to grow.';
  if(b.level<5)return 'As your business grows, balance stock, customers, staff and reputation.';
  return 'Higher levels bring more complicated decisions. Watch cash flow, reputation and stress together.';
}
async function performAction(kind){
  if(actionBusy)return;const b=businesses.find(x=>x.id===activeBusinessId);if(!b)return;
  const next={...b};let message='',xp=0;
  if(kind==='restock'){if(+b.cash<50)message='Not enough cash. You need R50.';else{next.cash=+b.cash-50;next.stock=+b.stock+5;next.stress=Math.min(100,+b.stress+1);xp=5;message='Bought 5 stock units for R50.';}}
  if(kind==='sell'){if(+b.stock<1)message='No stock available. Buy stock before making a sale.';else{next.stock=+b.stock-1;next.cash=+b.cash+30;next.customers=+b.customers+1;next.reputation=Math.min(100,+b.reputation+1);next.stress=Math.min(100,+b.stress+1);xp=10;message='Sale completed! You earned R30.';}}
  if(kind==='advertise'){if(+b.cash<100)message='Not enough cash. Advertising costs R100.';else{next.cash=+b.cash-100;next.reputation=Math.min(100,+b.reputation+5);next.stress=Math.min(100,+b.stress+4);xp=15;message='Campaign launched. Reputation increased by 5.';}}
  if(kind==='hire'){if(+b.cash<250)message='Not enough cash. Hiring costs R250.';else{next.cash=+b.cash-250;next.employees=+b.employees+1;next.stress=Math.max(0,+b.stress-10);xp=20;message='Employee hired. Stress reduced by 10.';}}
  if(kind==='upgrade'){const needed=100*+b.level,cost=300*+b.level;if(+b.level>=100)message='You have reached the current maximum level.';else if(+b.experience<needed)message='You need '+needed+' XP to unlock this level.';else if(+b.cash<cost)message='You need '+money(cost)+' to upgrade.';else{next.level=+b.level+1;next.experience=+b.experience-needed;next.cash=+b.cash-cost;next.stress=Math.min(100,+b.stress+8);message='Business upgraded to Level '+next.level+'!';}}
  if(message&&next.cash===b.cash&&next.stock===b.stock&&next.employees===b.employees&&next.level===b.level&&next.experience===b.experience){$('game-message').textContent=message;return;}
  next.experience=+next.experience+xp;actionBusy=true;$('game-message').textContent='Saving your decision…';document.querySelectorAll('.game-action').forEach(x=>x.disabled=true);
  const {data,error}=await supabase.from('player_businesses').update({cash:next.cash,stock:next.stock,customers:next.customers,employees:next.employees,reputation:next.reputation,stress:next.stress,level:next.level,experience:next.experience,updated_at:new Date().toISOString()}).eq('id',b.id).eq('owner_id',currentUser.id).select('*').single();
  actionBusy=false;if(error){$('game-message').textContent='Could not save action: '+error.message;openBusiness(b.id);return;}
  businesses=businesses.map(x=>x.id===b.id?data:x);renderBusinesses();openBusiness(b.id);$('game-message').textContent=message+' +'+xp+' XP';$('business-lesson').textContent=lessonFor(data);
}
function fillBusinessSelectors(){
  ['listing-business','website-business'].forEach(id=>{const select=$(id);if(!select)return;const old=select.value;select.replaceChildren();businesses.forEach(b=>{const o=document.createElement('option');o.value=b.id;o.textContent=b.business_name;select.append(o);});if(businesses.some(b=>b.id===old))select.value=old;});
}
async function enterGame(user){
  currentUser=user;const profile=await supabase.from('player_profiles').select('display_name,username,country').eq('id',user.id).maybeSingle();
  const name=profile.data?.username||profile.data?.display_name||user.user_metadata?.username||'Player';$('player-name').textContent=name;$('welcome-name').textContent=name;showScreen('game-screen');setView('businesses');await loadBusinesses();
  if(meetingChannel)supabase.removeChannel(meetingChannel);meetingChannel=supabase.channel('worldbiz-meetings-live').on('postgres_changes',{event:'*',schema:'public',table:'world_meetings'},()=>{if(!$('world-meetings-view').classList.contains('hidden'))loadMeetings();}).subscribe();
  if(marketChannel)supabase.removeChannel(marketChannel);marketChannel=supabase.channel('worldbiz-market-live').on('postgres_changes',{event:'*',schema:'public',table:'marketplace_listings'},()=>{if(!$('world-marketplace-view').classList.contains('hidden'))loadMarketplace();}).subscribe();
}
async function checkSession(){const {data:{session}}=await supabase.auth.getSession();if(session?.user)await enterGame(session.user);}
function renderCard(container,title,description,meta,buttonText,onClick,disabled=false){
  const card=document.createElement('article');card.className='world-card';const h=document.createElement('h3');h.textContent=title;const p=document.createElement('p');p.textContent=description||'';const small=document.createElement('small');small.textContent=meta||'';card.append(h,p,small);
  if(buttonText){const btn=document.createElement('button');btn.type='button';btn.className='button button-secondary compact';btn.textContent=buttonText;btn.disabled=disabled;btn.addEventListener('click',onClick);card.append(btn);}container.append(card);
}
async function loadMarketplace(){
  const target=$('marketplace-list');if(!target)return;target.replaceChildren();const {data,error}=await supabase.from('marketplace_listings').select('*').order('created_at',{ascending:false}).limit(50);
  if(error){renderCard(target,'Could not load marketplace',error.message,'');return;}if(!data?.length){renderCard(target,'No listings yet','Be the first business to offer a product or service.','','');return;}
  data.forEach(item=>renderCard(target,item.title,item.description||'No description',item.country+' · '+money(item.price)+' · '+item.quantity+' available','Request item',async()=>{
    if(item.seller_id===currentUser.id){alert('This is your own listing.');return;}
    const {error:orderError}=await supabase.from('marketplace_orders').insert({listing_id:item.id,buyer_id:currentUser.id,seller_id:item.seller_id,quantity:1,unit_price:item.price,total_price:item.price});
    if(orderError)alert('Could not request item: '+orderError.message);else{alert('Request sent to the seller.');loadOrders();}
  },item.quantity<1));
}
async function loadOrders(){
  const target=$('marketplace-orders');if(!target)return;target.replaceChildren();const uid=currentUser.id;
  const {data,error}=await supabase.from('marketplace_orders').select('*').or('buyer_id.eq.'+uid+',seller_id.eq.'+uid).order('created_at',{ascending:false}).limit(30);
  if(error){renderCard(target,'Could not load requests',error.message,'');return;}if(!data?.length){renderCard(target,'No trade requests','Your purchase and sales requests will appear here.','','');return;}
  data.forEach(order=>{const seller=order.seller_id===uid;renderCard(target,(seller?'Incoming request':'Your request')+' · '+order.status,'Quantity: '+order.quantity+' · Total: '+money(order.total_price),safeDate(order.created_at),seller&&order.status==='requested'?'Accept request':null,async()=>{const {error:e}=await supabase.from('marketplace_orders').update({status:'accepted'}).eq('id',order.id).eq('seller_id',uid);if(e)alert(e.message);else loadOrders();});});
}
async function loadMeetings(){
  const target=$('meeting-list');if(!target)return;target.replaceChildren();const {data,error}=await supabase.from('world_meetings').select('*').in('status',['scheduled','live']).order('starts_at',{ascending:true}).limit(50);
  if(error){renderCard(target,'Could not load meetings',error.message,'');return;}if(!data?.length){renderCard(target,'No meetings scheduled','Create a meeting and invite other WorldBiz players.','','');return;}
  for(const m of data){const own=m.host_id===currentUser.id;renderCard(target,m.title,m.agenda||'No agenda provided',safeDate(m.starts_at)+' · '+m.status,own?'Open host chat':'Join meeting',()=>joinMeeting(m),false);}
}
async function joinMeeting(m){
  const {error}=await supabase.from('meeting_participants').insert({meeting_id:m.id,user_id:currentUser.id});
  if(error&&!/duplicate key/i.test(error.message)){alert('Could not join: '+error.message);return;}await openMeeting(m);
}
async function openMeeting(m){
  if(currentMeetingId&&currentMeetingId!==m.id)await leaveMeeting();
  currentMeetingId=m.id;$('meeting-chat').classList.remove('hidden');$('chat-title').textContent=m.title+' — live text chat';await loadMessages();
  if(messageChannel)supabase.removeChannel(messageChannel);
  messageChannel=supabase.channel('meeting-chat-'+m.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'meeting_messages',filter:'meeting_id=eq.'+m.id},payload=>appendMessage(payload.new)).subscribe();
}
function appendMessage(m){
  const box=$('chat-messages');if(box.querySelector('[data-message="'+m.id+'"]'))return;const line=document.createElement('div');line.className='chat-line';line.dataset.message=m.id;const who=document.createElement('strong');who.textContent=m.sender_id===currentUser.id?'You':m.sender_id.slice(0,8);const body=document.createElement('span');body.textContent=m.message;const when=document.createElement('small');when.textContent=safeDate(m.created_at);line.append(who,body,when);box.append(line);box.scrollTop=box.scrollHeight;
}
async function loadMessages(){
  const box=$('chat-messages');box.replaceChildren();const {data,error}=await supabase.from('meeting_messages').select('*').eq('meeting_id',currentMeetingId).order('created_at',{ascending:true}).limit(100);
  if(error){const p=document.createElement('p');p.textContent='Could not load chat: '+error.message;box.append(p);return;}data.forEach(appendMessage);
}

async function leaveMeeting(removeMembership=true){
  await leaveVoiceChat();
  if(messageChannel){supabase.removeChannel(messageChannel);messageChannel=null;}
  if(removeMembership&&currentMeetingId&&currentUser)await supabase.from('meeting_participants').delete().eq('meeting_id',currentMeetingId).eq('user_id',currentUser.id);
  currentMeetingId=null;$('meeting-chat').classList.add('hidden');$('voice-panel').classList.add('hidden');
}

function websiteBusiness(){return businesses.find(b=>b.id===$('website-business').value);}
function fillWebsiteBusinesses(){fillBusinessSelectors();}
function renderWebsitePreview(){
  $('preview-headline').textContent=$('website-headline').value||'Welcome to our business';$('preview-about').textContent=$('website-about').value||'Your business introduction will appear here.';
  const chips=$('preview-services');chips.replaceChildren();$('website-services').value.split(',').map(x=>x.trim()).filter(Boolean).forEach(s=>{const span=document.createElement('span');span.textContent=s;chips.append(span);});$('preview-contact').textContent=$('website-contact').value?'Contact: '+$('website-contact').value:'';
}
function loadWebsiteEditor(){
  const b=websiteBusiness();if(!b){['website-headline','website-about','website-services','website-contact'].forEach(id=>$(id).value='');renderWebsitePreview();return;}
  const w=b.website_content||{};$('website-headline').value=w.headline||'Welcome to '+b.business_name;$('website-about').value=w.about||b.description||'';$('website-services').value=Array.isArray(w.services)?w.services.join(', '):'';$('website-contact').value=w.contact||'';renderWebsitePreview();
}
async function loadPublicBusinessPages(){
  const target=$('public-business-pages');if(!target)return;target.replaceChildren();
  const {data,error}=await supabase.from('world_business_pages').select('*').eq('published',true).order('updated_at',{ascending:false}).limit(30);
  if(error){renderCard(target,'Website directory unavailable',error.message,'');return;}
  if(!data?.length){renderCard(target,'No published websites yet','Publish your business website to appear here.','','');return;}
  data.forEach(page=>{const content=page.page_content||{};renderCard(target,page.business_name,content.about||'Business website',page.business_type+' · '+page.country+' · /'+page.slug,null,null);});
}
async function saveWebsite(publish=false){
  const b=websiteBusiness();if(!b){alert('Create a business first.');return;}
  const content={published:publish,headline:$('website-headline').value.trim(),about:$('website-about').value.trim(),services:$('website-services').value.split(',').map(x=>x.trim()).filter(Boolean),contact:$('website-contact').value.trim()};
  const slug=(b.business_name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'business')+'-'+b.id.slice(0,8);
  const page={business_id:b.id,owner_id:currentUser.id,business_name:b.business_name,business_type:b.business_type,country:b.country||'South Africa',slug,page_content:content,published:publish,updated_at:new Date().toISOString()};
  const {error:pageError}=await supabase.from('world_business_pages').upsert(page,{onConflict:'business_id'});
  if(pageError){alert('Could not publish website: '+pageError.message);return;}
  const {data,error}=await supabase.from('player_businesses').update({website_content:content,updated_at:new Date().toISOString()}).eq('id',b.id).eq('owner_id',currentUser.id).select('*').single();
  if(error){alert('Website page saved, but business profile sync failed: '+error.message);return;}
  businesses=businesses.map(x=>x.id===b.id?data:x);alert(publish?'Website published for other WorldBiz players.':'Website saved as a private draft.');renderWebsitePreview();loadPublicBusinessPages();
}
$('install-choice').addEventListener('click',async()=>{if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true){showAuth();return;}if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;showAuth();}else{$('install-note').textContent='If no install prompt appears, use your browser menu and choose Install app or Add to Home screen.';showAuth();}});
$('browser-choice').addEventListener('click',e=>{e.preventDefault();showAuth();history.replaceState(null,'',location.pathname);});
$('back-welcome').addEventListener('click',e=>{e.preventDefault();showScreen('welcome-screen');history.replaceState(null,'',location.pathname);});
$('switch-auth').addEventListener('click',switchMode);
$('auth-form').addEventListener('submit',async e=>{
  e.preventDefault();const username=$('username').value.trim(),enteredEmail=$('email').value.trim(),password=$('password').value,country=$('country').value;
  $('auth-submit').disabled=true;$('auth-submit').textContent=authMode==='signup'?'Creating account…':'Signing in…';setMessage('');
  try{
    if(authMode==='signup'){
      if(!/^[a-zA-Z0-9_]{3,20}$/.test(username))throw new Error('Username must be 3–20 characters and use only letters, numbers or underscores.');
      if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(enteredEmail))throw new Error('Enter a valid email address.');
      if(!country)throw new Error('Please choose your starting country.');
      const {data,error}=await supabase.auth.signUp({email:enteredEmail,password,options:{data:{display_name:username,username:username.toLowerCase(),country}}});
      if(error)throw error;
      if(data.session?.user)await enterGame(data.session.user);
      else setMessage('Account created. Check your email if confirmation is enabled in the game settings.');
    }else{
      const loginEmail=enteredEmail.includes('@')?enteredEmail:usernameEmail(enteredEmail);
      const {data,error}=await supabase.auth.signInWithPassword({email:loginEmail,password});
      if(error)throw error;await enterGame(data.user);
    }
  }catch(error){const raw=error.message||'Something went wrong. Please try again.';setMessage(/already registered|duplicate key|unique constraint/i.test(raw)?'That email or username is already registered. Try signing in or choose another one.':raw,true);}
  finally{$('auth-submit').disabled=false;$('auth-submit').innerHTML=authMode==='signup'?'Create account <span>→</span>':'Sign in <span>→</span>';}
});
$('new-business').addEventListener('click',()=>$('business-dialog').showModal());
$('cancel-business').addEventListener('click',()=>$('business-dialog').close());
$('back-businesses').addEventListener('click',()=>{$('business-detail').classList.add('hidden');$('business-list').classList.remove('hidden');activeBusinessId=null;});
[['action-restock','restock'],['action-sell','sell'],['action-advertise','advertise'],['action-hire','hire'],['action-upgrade','upgrade']].forEach(([id,kind])=>$(id).addEventListener('click',()=>performAction(kind)));
$('business-form').addEventListener('submit',async e=>{
  e.preventDefault();const businessName=$('business-name').value.trim(),businessType=$('business-type').value.trim();if(!businessName||!businessType||!currentUser)return;
  const functions=[...document.querySelectorAll('input[name="business-function"]:checked')].map(x=>x.value);
  if(!functions.length){alert('Choose at least one business function.');return;}
  const button=$('business-form').querySelector('[type="submit"]');button.disabled=true;button.textContent='Saving…';
  const payload={owner_id:currentUser.id,business_name:businessName,business_type:businessType,business_idea:$('business-idea').value.trim(),description:$('business-description').value.trim(),country:$('business-country').value,enabled_functions:functions,is_public:$('business-public').checked};
  const {error}=await supabase.from('player_businesses').insert(payload);button.disabled=false;button.textContent='Create business';
  if(error){$('save-status-text').textContent='Could not save: '+error.message;return;}$('business-dialog').close();$('business-form').reset();await loadBusinesses();
});
$('sign-out').addEventListener('click',async()=>{await leaveMeeting();if(meetingChannel)supabase.removeChannel(meetingChannel);if(marketChannel)supabase.removeChannel(marketChannel);await supabase.auth.signOut();currentUser=null;businesses=[];activeBusinessId=null;showScreen('welcome-screen');});
document.querySelectorAll('.world-nav button').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
$('listing-form').addEventListener('submit',async e=>{e.preventDefault();const businessId=$('listing-business').value;if(!businessId){alert('Create a business first.');return;}const b=businesses.find(x=>x.id===businessId);const payload={business_id:businessId,seller_id:currentUser.id,title:$('listing-title').value.trim(),description:$('listing-description').value.trim(),price:Number($('listing-price').value),quantity:Number($('listing-quantity').value),country:b.country||'South Africa'};const {error}=await supabase.from('marketplace_listings').insert(payload);if(error)alert('Could not publish: '+error.message);else{$('listing-form').reset();loadMarketplace();}});
$('meeting-form').addEventListener('submit',async e=>{e.preventDefault();const starts=new Date($('meeting-start').value);if(Number.isNaN(starts.getTime())){alert('Choose a valid meeting time.');return;}const {data,error}=await supabase.from('world_meetings').insert({host_id:currentUser.id,title:$('meeting-title').value.trim(),agenda:$('meeting-agenda').value.trim(),starts_at:starts.toISOString()}).select('*').single();if(error){alert('Could not create meeting: '+error.message);return;}const join=await supabase.from('meeting_participants').insert({meeting_id:data.id,user_id:currentUser.id});if(join.error)console.warn(join.error);$('meeting-form').reset();await loadMeetings();openMeeting(data);});
$('chat-form').addEventListener('submit',async e=>{e.preventDefault();const message=$('chat-input').value.trim();if(!message||!currentMeetingId)return;$('chat-input').value='';const {error}=await supabase.from('meeting_messages').insert({meeting_id:currentMeetingId,sender_id:currentUser.id,message});if(error)alert('Message not sent: '+error.message);});

['website-headline','website-about','website-services','website-contact'].forEach(id=>$(id).addEventListener('input',renderWebsitePreview));
$('website-business').addEventListener('change',loadWebsiteEditor);$('save-website').addEventListener('click',()=>saveWebsite(false));$('publish-website').addEventListener('click',()=>saveWebsite(true));
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
window.addEventListener('appinstalled',()=>{installPrompt=null;$('install-note').textContent='WorldBiz is installed on this device.';});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
supabase.auth.onAuthStateChange((_event,session)=>{if(session?.user&&!currentUser)enterGame(session.user);});
checkSession();
