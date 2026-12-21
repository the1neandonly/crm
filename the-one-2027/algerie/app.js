// The key below is Supabase's publishable key: it is meant to be public.
// The database lets it add an entry and nothing else (no reading, no editing).
const API = 'https://kfoftberdejuiiemmjpr.supabase.co/rest/v1/dto_giveaway_entries';
const KEY = 'sb_publishable_WTVnUOlzHkfVMlvU-kCDQw_F8B3ZHce';
const DEADLINE = new Date('2027-02-01T00:00:00+01:00');

const $ = id => document.getElementById(id);
const form = $('form');
const steps = [...document.querySelectorAll('.step')];
const started = Date.now();
let current = 0;

if (Date.now() >= DEADLINE) {
  form.hidden = true;
  $('closed').hidden = false;
  document.querySelector('.jump').hidden = true;
}

$('company').addEventListener('input', e => {
  $('live').textContent = e.target.value.trim() || 'votre promotion';
});

function show(i, focus = true) {
  current = i;
  steps.forEach((s, n) => { s.hidden = n !== i; });
  $('progress-text').textContent = `Étape ${i + 1} sur ${steps.length}`;
  $('bar').style.transform = `scaleX(${(i + 1) / steps.length})`;
  $('back').hidden = i === 0;
  $('next').textContent = i === steps.length - 1 ? 'Envoyer ma candidature' : 'Continuer';
  $('time').hidden = i !== 0;
  $('error').hidden = true;
  if (focus) {
    $('candidature').scrollIntoView({ block: 'start' });
    steps[i].querySelector('legend').focus({ preventScroll: true });
  }
}

function message(el) {
  const v = el.validity;
  if (el.type === 'checkbox') return 'Cochez cette case pour envoyer votre candidature.';
  if (v.valueMissing || !el.value.trim()) return el.tagName === 'SELECT' ? 'Choisissez une réponse.' : 'Répondez à cette question.';
  if (v.typeMismatch) return 'Vérifiez cette adresse, par exemple contact@promotion.dz.';
  if (el.value.trim().length < el.minLength) return el.name === 'phone' ? 'Vérifiez ce numéro.' : 'Ajoutez quelques mots de plus.';
  return '';
}

// 0555 12 34 56 -> +213555123456. The CRM reads a 10-digit number starting with 0 as French.
function dzPhone(p) {
  let d = p.replace(/[^\d+]/g, '').replace(/^00/, '+');
  if (/^0\d{8,9}$/.test(d)) d = '+213' + d.slice(1);
  else if (/^213\d{8,9}$/.test(d)) d = '+' + d;
  return d.replace(/^\+2130(\d{8,9})$/, '+213$1');
}

function clear(el) {
  el.removeAttribute('aria-invalid');
  const old = $(el.name + '-msg');
  if (old) {
    old.remove();
    const ids = (el.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== el.name + '-msg');
    ids.length ? el.setAttribute('aria-describedby', ids.join(' ')) : el.removeAttribute('aria-describedby');
  }
}

function check(step) {
  let first = null;
  step.querySelectorAll('[required]').forEach(el => {
    clear(el);
    const bad = el.type === 'checkbox' ? !el.checked
      : !el.value.trim() || !el.checkValidity() || (el.minLength > 0 && el.value.trim().length < el.minLength);
    if (!bad) return;
    const p = document.createElement('p');
    p.className = 'msg'; p.id = el.name + '-msg'; p.textContent = message(el) || 'Vérifiez cette réponse.';
    (el.type === 'checkbox' ? el.closest('label') : el).after(p);
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', [el.getAttribute('aria-describedby'), p.id].filter(Boolean).join(' '));
    first = first || el;
  });
  if (first) first.focus();
  return !first;
}

form.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid')) clear(e.target); });
$('back').addEventListener('click', () => show(current - 1));

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (!check(steps[current])) return;
  if (current < steps.length - 1) return show(current + 1);

  const data = new FormData(form);
  const val = n => (data.get(n) || '').trim();
  const entry = {
    company: val('company'), full_name: val('full_name'), email: val('email'), phone: dzPhone(val('phone')),
    city: val('city') + ', Algérie', website: val('website') || null, activity: val('activity'),
    client_sources: data.getAll('client_sources'), client_value: val('client_value'), decision_maker: val('decision_maker'),
    goal_12m: val('goal_12m'), obstacle: val('obstacle'), tried: val('tried'),
    why_you: val('why_you'), why_now: val('why_now'), availability: val('availability'), budget: val('budget'),
    no_offers: val('offers') !== 'oui', rules_accepted: data.has('rules_accepted'),
    // Always starts with "dz": the database keeps this edition open until 31 January thanks to it.
    source: ('dz:' + (new URLSearchParams(location.search).get('src') || 'direct')).slice(0, 120),
  };

  const btn = $('next');
  btn.disabled = true; btn.textContent = 'Envoi en cours'; $('error').hidden = true;
  try {
    // A filled hidden field or an instant answer is a robot: show the end screen, store nothing.
    const robot = val('fax') || Date.now() - started < 8000;
    if (!robot) {
      const r = await fetch(API, {
        method: 'POST',
        headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(entry),
      });
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        throw new Error(/this address/.test(body.message) ? 'duplicate' : 'failed');
      }
    }
    form.hidden = true;
    $('done-name').textContent = entry.company;
    $('done-mail').textContent = entry.email;
    $('done').hidden = false;
    $('done').focus();
    $('candidature').scrollIntoView({ block: 'start' });
  } catch (err) {
    $('error').textContent = err.message === 'duplicate'
      ? 'Nous avons déjà reçu plusieurs candidatures avec cette adresse aujourd\'hui.'
      : 'L\'envoi n\'a pas fonctionné. Vos réponses sont toujours là : vérifiez votre connexion et réessayez.';
    $('error').hidden = false;
    btn.disabled = false; btn.textContent = 'Envoyer ma candidature';
  }
});

show(0, false);
