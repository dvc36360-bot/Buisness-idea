import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm';

const SUPABASE_URL = 'https://hbkkyigdgtkxhcqnzzqy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_AFqHrtZzxuA-iW-RRohjkg_tU5_0MJf';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = (id) => document.getElementById(id);
const screens = ['welcome-screen','auth-screen','game-screen'];
let authMode = 'signup';
let installPrompt = null;
let currentUser = null;

function showScreen(id) {
  screens.forEach(screen => $(screen).classList.toggle('hidden', screen !== id));
}
function setMessage(message, error = false) {
  $('auth-message').textContent = message;
  $('auth-message').style.color = error ? '#ffb3a8' : 'var(--accent)';
}
function usernameEmail(username) { return username.trim().toLowerCase() + '@accounts.worldbiz.invalid'; }
function showAuth() {
  authMode = 'signup';
  $('auth-title').textContent = 'Create your account';
  $('auth-description').textContent = 'Your own account keeps your businesses and progress safe across devices.';
  $('name-wrap').classList.remove('hidden');
  $('country-wrap').classList.remove('hidden');
  $('password').autocomplete = 'new-password';
  $('auth-submit').innerHTML = 'Create account <span>→</span>';
  $('switch-copy').textContent = 'Already have an account?';
  $('switch-auth').textContent = 'Sign in';
  setMessage('');
  showScreen('auth-screen');
}
function switchMode() {
  authMode = authMode === 'signup' ? 'signin' : 'signup';
  const signup = authMode === 'signup';
  $('auth-title').textContent = signup ? 'Create your account' : 'Welcome back';
  $('auth-description').textContent = signup ? 'Your own account keeps your businesses and progress safe across devices.' : 'Sign in to continue where you left off.';
  $('name-wrap').classList.add('hidden');
  $('country-wrap').classList.toggle('hidden', !signup);
  $('password').autocomplete = signup ? 'new-password' : 'current-password';
  $('auth-submit').innerHTML = signup ? 'Create account <span>→</span>' : 'Sign in <span>→</span>';
  $('switch-copy').textContent = signup ? 'Already have an account?' : 'New to WorldBiz?';
  $('switch-auth').textContent = signup ? 'Sign in' : 'Create account';
  setMessage('');
}
function money(value) {
  return new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR',maximumFractionDigits:0}).format(Number(value || 0));
}
async function loadBusinesses() {
  $('save-status-text').textContent = 'Loading your saved progress…';
  const { data, error } = await supabase.from('player_businesses').select('*').eq('owner_id', currentUser.id).order('created_at',{ascending:true});
  if (error) {
    $('save-status-text').textContent = 'Could not load progress: ' + error.message;
    return;
  }
  renderBusinesses(data || []);
  $('save-status-text').textContent = 'Connected — progress is saved online.';
}
function renderBusinesses(businesses) {
  const list = $('business-list');
  list.innerHTML = '';
  if (!businesses.length) {
    list.innerHTML = '<div class="empty-state">You have not started a business yet. Create your first business to begin your WorldBiz journey. Your progress will be saved to your account.</div>';
    return;
  }
  for (const business of businesses) {
    const card = document.createElement('article');
    card.className = 'business-card';
    const title = document.createElement('h3');
    title.textContent = business.business_name;
    const type = document.createElement('div');
    type.className = 'business-type';
    type.textContent = business.business_type;
    const level = document.createElement('div');
    level.className = 'level-line';
    level.innerHTML = '<span class="level-tag">LEVEL ' + Number(business.level) + '</span><span>' + Number(business.experience) + ' XP</span>';
    const stats = document.createElement('div');
    stats.className = 'stats';
    const values = [['Cash',money(business.cash)],['Stock',business.stock],['Customers',business.customers],['Employees',business.employees],['Reputation',business.reputation + '/100'],['Stress',business.stress + '/100']];
    for (const [label,value] of values) {
      const item = document.createElement('div');
      item.className = 'stat';
      const small = document.createElement('small'); small.textContent = label;
      const strong = document.createElement('strong'); strong.textContent = value;
      item.append(small,strong); stats.append(item);
    }
    card.append(title,type,level,stats);
    list.append(card);
  }
}
async function enterGame(user) {
  currentUser = user;
  const profile = await supabase.from('player_profiles').select('display_name, username, country').eq('id',user.id).maybeSingle();
  const name = profile.data?.username || profile.data?.display_name || user.user_metadata?.username || 'Player';
  $('player-name').textContent = name;
  $('welcome-name').textContent = name;
  showScreen('game-screen');
  await loadBusinesses();
}
async function checkSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) await enterGame(session.user);
}
$('install-choice').addEventListener('click', async () => {
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) {
    showAuth(); return;
  }
  if (installPrompt) {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    showAuth();
  } else {
    $('install-note').textContent = 'If no install prompt appears, use your browser menu and choose “Install app” or “Add to Home screen”. You can still continue in your browser.';
    showAuth();
  }
});
$('browser-choice').addEventListener('click', showAuth);
$('back-welcome').addEventListener('click', () => showScreen('welcome-screen'));
$('switch-auth').addEventListener('click', switchMode);
$('auth-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = $('username').value.trim();
  const email = usernameEmail(username);
  const password = $('password').value;
  const country = $('country').value;
  $('auth-submit').disabled = true;
  $('auth-submit').textContent = authMode === 'signup' ? 'Creating account…' : 'Signing in…';
  setMessage('');
  try {
    if (authMode === 'signup') {
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) throw new Error('Username must be 3–20 characters and use only letters, numbers or underscores.');
      if (!country) throw new Error('Please choose your starting country.');
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { display_name: username, username: username.toLowerCase(), country } }
      });
      if (error) throw error;
      if (data.session?.user) {
        await enterGame(data.session.user);
      } else {
        setMessage('Account created, but automatic login is waiting for the project’s email-confirmation setting to be switched off.');
      }
    } else {
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) throw new Error('Enter your username (3–20 letters, numbers or underscores).');
      const { data, error } = await supabase.auth.signInWithPassword({email,password});
      if (error) throw error;
      await enterGame(data.user);
    }
  } catch (error) {
    const raw = error.message || 'Something went wrong. Please try again.';
    setMessage(/already registered|duplicate key|unique constraint/i.test(raw) ? 'Username already taken. Please choose another one.' : raw, true);
  } finally {
    $('auth-submit').disabled = false;
    $('auth-submit').innerHTML = authMode === 'signup' ? 'Create account <span>→</span>' : 'Sign in <span>→</span>';
  }
});
$('new-business').addEventListener('click', () => $('business-dialog').showModal());
$('cancel-business').addEventListener('click', () => $('business-dialog').close());
$('business-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const businessName = $('business-name').value.trim();
  const businessType = $('business-type').value.trim();
  if (!businessName || !businessType || !currentUser) return;
  const createButton = $('business-form').querySelector('[type="submit"]');
  createButton.disabled = true; createButton.textContent = 'Saving…';
  const { error } = await supabase.from('player_businesses').insert({
    owner_id: currentUser.id, business_name: businessName, business_type: businessType
  });
  createButton.disabled = false; createButton.textContent = 'Create business';
  if (error) {
    $('save-status-text').textContent = 'Could not save: ' + error.message;
    return;
  }
  $('business-dialog').close();
  $('business-form').reset();
  await loadBusinesses();
});
$('sign-out').addEventListener('click', async () => {
  await supabase.auth.signOut();
  currentUser = null;
  showScreen('welcome-screen');
});
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  $('install-note').textContent = 'WorldBiz is installed on this device.';
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
supabase.auth.onAuthStateChange((_event, session) => {
  if (session?.user && !currentUser) enterGame(session.user);
});
checkSession();
