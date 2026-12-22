'use strict';
// Yehti hediye yönetimi. Güvenlik bu sayfada değil Firebase'de: hediyeyi sadece "admins" koleksiyonunda
// kimliği olan hesap oluşturabilir (oyun reposu: firebase/firestore.rules). Aşağıdaki anahtar gizli değildir,
// Firebase web anahtarları herkese açık olacak şekilde tasarlanmıştır.
const FIREBASE = { apiKey: 'AIzaSyDnB9cHZTt74ym7KACgO3MhuTT8DRfzBbE', projectId: 'yehti-the-archer' };
const ADMIN_EMAIL = 'yonetim@docibala.com';
const MAX_ITEMS = 6;

const $ = id => document.getElementById(id);
const DOCS = `projects/${FIREBASE.projectId}/databases/(default)/documents`;
const API = 'https://firestore.googleapis.com/v1/';
let session = null; // { token, refresh, until } sadece bellekte: sayfa kapanınca çıkış yapılmış olur
let picked = [];

class ApiError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }

async function call(url, opt) {
  let r;
  try { r = await fetch(url, opt); } catch { throw new ApiError('NETWORK', 0); }
  const j = await r.json().catch(() => ({}));
  const e = Array.isArray(j) ? j[0]?.error : j.error;
  if (!r.ok || e) throw new ApiError(String(e?.message || e || r.status), r.status);
  return j;
}

const post = (url, body, headers = {}) => call(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

async function login(password) {
  const j = await post(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE.apiKey}`, { email: ADMIN_EMAIL, password, returnSecureToken: true });
  session = { token: j.idToken, refresh: j.refreshToken, until: Date.now() + (j.expiresIn - 300) * 1000 };
}

async function auth() {
  if (Date.now() > session.until) {
    const j = await post(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE.apiKey}`, { grant_type: 'refresh_token', refresh_token: session.refresh });
    session = { token: j.id_token, refresh: j.refresh_token, until: Date.now() + (j.expires_in - 300) * 1000 };
  }
  return { Authorization: 'Bearer ' + session.token };
}

function errText(e) {
  if (e.code === 'NETWORK') return 'İnternete bağlanılamadı. Tekrar dene.';
  if (/INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(e.code)) return 'Şifre yanlış.';
  if (/TOO_MANY/.test(e.code)) return 'Çok fazla yanlış deneme oldu. Biraz bekleyip tekrar dene.';
  if (e.status === 403) return 'Bu hesabın yönetici izni yok.';
  return 'Bir hata oluştu: ' + e.code;
}

function say(id, text, ok) { $(id).textContent = text; $(id).classList.toggle('ok', !!ok); }

// Oyundaki Cloud.NameKey ile aynı: "Işık", "IŞIK" ve "ışık" tek isim sayılır.
const nameKey = n => n.trim().replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase().replace(/ı/g, 'i');

async function findPlayer(name) {
  const key = nameKey(name);
  if (key.length < 3 || !/^[\p{L}\p{N}]+$/u.test(key)) return null;
  try {
    const d = await call(`${API}${DOCS}/usernames/${encodeURIComponent(key)}`, { headers: await auth() });
    return { uid: d.fields.uid.stringValue, name: d.fields.name.stringValue };
  } catch (e) { if (e.status === 404) return null; throw e; }
}

const str = v => ({ stringValue: v }), int = v => ({ integerValue: String(v) });

function newId() {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz234567';
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), b => abc[b % abc.length]).join('');
}

async function sendGift(g) {
  const fields = {
    to: str(g.to), toName: str(g.toName), altin: int(g.altin), platinum: int(g.platinum),
    items: { arrayValue: { values: g.items.map(str) } }, msg: str(g.msg), msgEn: str(g.msgEn), claimed: { booleanValue: false },
  };
  if (g.to === 'all') fields.until = { timestampValue: new Date(Date.now() + g.days * 864e5).toISOString() };
  // Kimlik önceden belli ve belge "yoksa oluştur": bağlantı koparsa aynı hediye yeniden denenince iki kez gitmez.
  try {
    await post(`${API}${DOCS}:commit`, { writes: [{
      update: { name: `${DOCS}/gifts/${g.id}`, fields }, currentDocument: { exists: false },
      updateTransforms: [{ fieldPath: 'created', setToServerValue: 'REQUEST_TIME' }],
    }] }, await auth());
  } catch (e) { if (e.status !== 409) throw e; }
}

const itemName = id => (ITEMS.find(i => i[0] === id) || [id, id])[1];
const num = n => Number(n).toLocaleString('tr-TR');
function contents(g) {
  return [g.altin && num(g.altin) + ' Altın', g.platinum && num(g.platinum) + ' Platinum', ...g.items.map(itemName)].filter(Boolean).join(', ');
}

function ask(title, body, yes) {
  $('dlgTitle').textContent = title; $('dlgBody').textContent = body; $('dlgYes').textContent = yes;
  const d = $('dlg');
  return new Promise(res => {
    $('dlgYes').onclick = () => d.close('yes');
    $('dlgNo').onclick = () => d.close('no');
    d.returnValue = 'no';
    d.onclose = () => res(d.returnValue === 'yes');
    d.showModal();
    $('dlgNo').focus();
  });
}

async function loadHistory() {
  const rows = await post(`${API}${DOCS}:runQuery`, { structuredQuery: { from: [{ collectionId: 'gifts' }], orderBy: [{ field: { fieldPath: 'created' }, direction: 'DESCENDING' }], limit: 30 } }, await auth());
  const box = $('history');
  box.replaceChildren();
  for (const { document: d } of rows) {
    if (!d) continue;
    const f = d.fields, all = f.to.stringValue === 'all';
    const g = { altin: +f.altin.integerValue, platinum: +f.platinum.integerValue, items: (f.items.arrayValue.values || []).map(v => v.stringValue) };
    const date = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    const ended = all && new Date(f.until.timestampValue) < new Date(), taken = !!f.claimed.timestampValue;
    const state = all ? (ended ? 'Süresi doldu' : date(f.until.timestampValue) + ' tarihine kadar geçerli') : taken ? 'Oyuncu aldı' : 'Henüz almadı';
    const row = document.createElement('div'), info = document.createElement('div');
    const b = document.createElement('b'), c = document.createElement('span'), s = document.createElement('small');
    b.textContent = all ? 'Tüm oyuncular' : f.toName.stringValue;
    c.textContent = contents(g);
    s.textContent = date(f.created.timestampValue) + ' · ' + state;
    row.className = 'row'; info.append(b, c, s); row.append(info);
    if (!taken && !ended) {
      const x = document.createElement('button');
      x.type = 'button'; x.textContent = 'Geri al';
      x.onclick = async () => {
        if (!await ask('Hediye geri alınsın mı?', all ? 'Henüz almamış olanlar artık alamaz. Alanlarda kalır.' : 'Oyuncu bu hediyeyi artık alamaz.', 'Geri al')) return;
        x.disabled = true;
        try { await call(API + d.name, { method: 'DELETE', headers: await auth() }); await loadHistory(); }
        catch (e) { x.disabled = false; say('giftMsg', errText(e)); }
      };
      row.append(x);
    }
    box.append(row);
  }
  if (!box.children.length) box.textContent = 'Henüz hediye göndermedin.';
}

function drawChips() {
  $('chips').replaceChildren(...picked.map(id => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = itemName(id) + ' ✕'; b.setAttribute('aria-label', itemName(id) + ' eşyasını çıkar');
    b.onclick = () => { picked = picked.filter(p => p !== id); drawChips(); };
    return b;
  }));
}

const groups = {};
for (const [id, name, group] of ITEMS) {
  if (!groups[group]) { groups[group] = document.createElement('optgroup'); groups[group].label = group; $('item').append(groups[group]); }
  groups[group].append(new Option(name, id));
}
$('item').onchange = () => {
  const id = $('item').value;
  $('item').value = '';
  if (!id || picked.includes(id)) return;
  if (picked.length >= MAX_ITEMS) return say('giftMsg', `En çok ${MAX_ITEMS} eşya ekleyebilirsin.`);
  picked.push(id); drawChips();
};

const who = () => document.querySelector('input[name=who]:checked').value;
function showWho() { $('oneBox').hidden = who() !== 'one'; $('allBox').hidden = who() !== 'all'; }
document.querySelectorAll('input[name=who]').forEach(r => r.onchange = showWho);

$('login').onsubmit = async ev => {
  ev.preventDefault();
  const btn = ev.submitter || $('login').querySelector('button');
  if (!FIREBASE.apiKey) return say('loginMsg', 'Firebase bağlantısı henüz ayarlanmadı.');
  btn.disabled = true; say('loginMsg', 'Giriş yapılıyor...', true);
  try {
    await login($('pw').value);
    await loadHistory();
    $('pw').value = ''; $('login').hidden = true; $('panel').hidden = false; say('loginMsg', '');
  } catch (e) { session = null; say('loginMsg', errText(e)); }
  btn.disabled = false;
};

let retry = null; // yarım kalan gönderim: { key, id }
$('gift').onsubmit = async ev => {
  ev.preventDefault();
  const btn = $('gift').querySelector('button.gold');
  const g = {
    to: 'all', toName: '', days: +$('days').value, items: [...picked],
    altin: Math.trunc(+$('altin').value || 0), platinum: Math.trunc(+$('plat').value || 0),
    msg: $('msg').value.trim(), msgEn: $('msgEn').value.trim(),
  };
  if (!g.altin && !g.platinum && !g.items.length) return say('giftMsg', 'Altın, Platinum ya da bir eşya ekle.');
  btn.disabled = true; say('giftMsg', '');
  try {
    if (who() === 'one') {
      const p = await findPlayer($('name').value);
      if (!p) return say('giftMsg', 'Bu isimde bir oyuncu bulunamadı.');
      g.to = p.uid; g.toName = p.name;
    }
    const target = g.to === 'all' ? `TÜM OYUNCULARA (${g.days} gün geçerli)` : g.toName;
    if (!await ask('Hediye gönderilsin mi?', `Kime: ${target}\nHediye: ${contents(g)}${g.msg ? '\nMesaj: ' + g.msg : ''}`, 'Gönder')) return;
    const key = JSON.stringify(g);
    if (retry?.key !== key) retry = { key, id: newId() };
    g.id = retry.id;
    await sendGift(g);
    retry = null;
    $('gift').reset(); picked = []; drawChips(); showWho();
    say('giftMsg', (g.to === 'all' ? 'Hediye tüm oyunculara gönderildi.' : `Hediye ${g.toName} isimli oyuncuya gönderildi.`), true);
    loadHistory().catch(() => {}); // liste yenilenemese de hediye gitti
  } catch (e) { say('giftMsg', errText(e)); }
  finally { btn.disabled = false; }
};
showWho();
