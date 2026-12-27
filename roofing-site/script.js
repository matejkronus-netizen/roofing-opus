// ---------- Hail gauge ----------
const SIZES = [
  { d: 0.25, t: '0.25″', say: '0.25 inches', o: 'Pea', hits: 0, does: 'Noisy, but it rarely marks a sound shingle roof.', next: 'Nothing to book. Clear the gutters.' },
  { d: 0.75, t: '0.75″', say: '0.75 inches', o: 'Penny', hits: 0, does: 'Can knock some grit loose on an older roof. Leaves and window screens usually suffer first.', next: 'Look for grit under the downspouts.' },
  { d: 1.0, t: '1.00″', say: '1 inch', o: 'Quarter', hits: 3, does: 'The National Weather Service calls hail severe from here up. Worn or brittle shingles can bruise.', next: 'Worth a check if your roof is showing its age.' },
  { d: 1.5, t: '1.50″', say: '1.5 inches', o: 'Ping-pong ball', hits: 5, does: 'Bruising is a real possibility, even on a roof in decent shape. You often can’t see it from the ground.', next: 'Book an inspection.' },
  { d: 1.75, t: '1.75″', say: '1.75 inches', o: 'Golf ball', hits: 7, does: 'Bruises are likely, and some shingles may crack through. Soft metal such as vents and gutters will show clear dents.', next: 'Book an inspection this week.' },
  { d: 2.0, t: '2.00″', say: '2 inches', o: 'Hen egg', hits: 8, does: 'Expect cracked shingles and dented metal. Skylights and vent caps can break.', next: 'Book an inspection and check the attic for damp.' },
  { d: 2.5, t: '2.50″', say: '2.5 inches', o: 'Tennis ball', hits: 9, does: 'Can punch through shingles and into the decking underneath.', next: 'Call us. Water may already be getting in.' },
  { d: 2.75, t: '2.75″', say: '2.75 inches', o: 'Baseball', hits: 10, does: 'Destructive to nearly any shingle roof, along with cars and windows.', next: 'Stay inside until it passes, then call us.' },
];
// Hit positions as fractions of the patch, spread so chalk rings stay apart.
const SPOTS = [[.27,.3],[.62,.22],[.45,.55],[.8,.48],[.14,.6],[.66,.76],[.88,.16],[.33,.82],[.09,.13],[.44,.1]];

const $ = (id) => document.getElementById(id);
const canvas = $('roof'), slider = $('size');
const base = document.createElement('canvas');
let ppi = 1, W = 0, H = 0;

function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function drawShingles() {
  base.width = W; base.height = H;
  const c = base.getContext('2d'), r = rng(7), course = 5.6 * ppi;
  for (let row = 0, y = 0; y < H; row++, y += course) {
    let x = -r() * 6 * ppi;
    while (x < W) {
      const w = (3 + r() * 5) * ppi, raised = r() > .45, l = (raised ? 33 : 27) + r() * 9;
      c.fillStyle = `hsl(${150 + r() * 30} ${4 + r() * 5}% ${l}%)`;
      c.fillRect(x, y, w + 1, course + 1);
      if (raised) { c.fillStyle = 'rgba(0,0,0,.38)'; c.fillRect(x + w, y, ppi * .13, course); c.fillRect(x, y + course - ppi * .28, w, ppi * .28); }
      x += w;
    }
    const g = c.createLinearGradient(0, y, 0, y + course * .3);
    g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, y, W, course * .3);
  }
  // Mineral granules
  const s = Math.max(1, ppi * .07), n = Math.min(60000, (W * H) / (s * s * 5));
  for (let i = 0; i < n; i++) {
    c.fillStyle = r() > .5 ? `rgba(225,235,228,${r() * .26})` : `rgba(0,0,0,${r() * .4})`;
    c.fillRect(r() * W, r() * H, s, s);
  }
}

function blob(c, x, y, rad, r, wobble) {
  c.beginPath();
  for (let i = 0; i <= 18; i++) {
    const a = (i % 18) / 18 * Math.PI * 2, k = rad * (1 + Math.sin(a * 3 + x) * wobble + (i % 18 ? (r() - .5) * wobble : 0));
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  c.closePath();
}

function chalkRing(c, x, y, rad, r) {
  const phase = r() * 6, sweep = Math.PI * 2 + .5, n = Math.ceil(rad * 7);
  for (let i = 0; i < n; i++) {
    const t = i / n, a = phase + t * sweep, k = rad * (1 + Math.sin(a * 2 + phase) * .05 + t * .09);
    c.fillStyle = `rgba(255,255,250,${.35 + r() * .6})`;
    const s = ppi * (.07 + r() * .12);
    c.fillRect(x + Math.cos(a) * k + (r() - .5) * ppi * .2, y + Math.sin(a) * k + (r() - .5) * ppi * .2, s, s);
  }
}

function draw() {
  const s = SIZES[slider.value], c = canvas.getContext('2d');
  c.drawImage(base, 0, 0);
  SPOTS.forEach(([fx, fy], i) => {
    const r = rng(100 + i), x = fx * W, y = fy * H, rad = s.d * ppi / 2;
    if (i < s.hits) {
      // Loosened granules, then the dark asphalt bruise with a lit lower rim
      for (let k = 0; k < 90; k++) { const a = r() * 6.28, m = rad * (.8 + r() * .75); c.fillStyle = `rgba(10,14,13,${r() * .6})`; c.fillRect(x + Math.cos(a) * m, y + Math.sin(a) * m, ppi * .1, ppi * .1); }
      const g = c.createRadialGradient(x - rad * .15, y - rad * .2, 0, x, y, rad);
      g.addColorStop(0, 'rgba(10,13,12,.92)'); g.addColorStop(.6, 'rgba(18,22,21,.8)'); g.addColorStop(1, 'rgba(24,28,27,.3)');
      blob(c, x, y, rad, r, .07); c.fillStyle = g; c.fill();
      c.beginPath(); c.arc(x, y, rad * .93, .3, 1.9); c.strokeStyle = 'rgba(215,225,220,.35)'; c.lineWidth = ppi * .09; c.stroke();
      if (s.d >= 1.75) {
        // Crescent tear where the mat gives way, showing pale fibreglass
        const a = r() * 6.28;
        c.beginPath(); c.arc(x, y, rad * .62, a, a + 1.9); c.arc(x + Math.cos(a + .95) * rad * -.12, y + Math.sin(a + .95) * rad * -.12, rad * .62, a + 1.8, a + .1, true); c.closePath();
        c.fillStyle = 'rgba(205,196,170,.75)'; c.fill();
      }
      chalkRing(c, x, y, rad + ppi * 1.05, r);
    } else if (!s.hits) {
      // Small hail sits on the roof without marking it
      c.beginPath(); c.arc(x, y, rad, 0, 7); c.fillStyle = '#e9f1ef'; c.fill();
    }
  });
  // Quarter for scale, 0.955 inches across
  const q = .955 * ppi / 2, qx = W * .93, qy = H * .87;
  c.save(); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = ppi * .3; c.shadowOffsetY = ppi * .1;
  c.beginPath(); c.arc(qx, qy, q, 0, 7); c.fillStyle = '#c3c8c8'; c.fill(); c.restore();
  c.beginPath(); c.arc(qx, qy, q * .84, 0, 7); c.strokeStyle = '#7c8484'; c.lineWidth = Math.max(1, ppi * .05); c.stroke();
  c.fillStyle = '#4e5656'; c.font = `700 ${q * .8}px Archivo, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('25¢', qx, qy);
}

function update() {
  const s = SIZES[slider.value];
  $('inches').textContent = s.t; $('object').textContent = s.o;
  $('does').textContent = s.does;
  $('next').innerHTML = '<strong></strong>'; $('next').firstChild.textContent = s.next;
  slider.setAttribute('aria-valuetext', `${s.say}, ${s.o.toLowerCase()}`);
  canvas.setAttribute('aria-label', s.hits ? `Three-foot-wide patch of shingle roof with ${s.hits} hail hits circled in chalk` : 'Three-foot-wide patch of shingle roof with small hail resting on it and no damage');
  if (W) draw();
}

new ResizeObserver(([e]) => {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(e.contentRect.width * dpr), h = Math.round(e.contentRect.height * dpr);
  if (!w || !h || (w === W && h === H)) return;
  W = canvas.width = w; H = canvas.height = h; ppi = W / 36;
  drawShingles(); draw();
}).observe(canvas);
slider.addEventListener('input', update);
update();

// ---------- Booking form ----------
const form = $('form');
const RULES = {
  name: (v) => v ? '' : 'Tell us who to ask for.',
  tel: (v) => v.replace(/\D/g, '').length >= 10 ? '' : 'Enter a 10-digit number so we can call back.',
  addr: (v) => v ? '' : 'We need the address to find the roof.',
};
function check(id) {
  const msg = RULES[id]($(id).value.trim());
  $(id + '-e').textContent = msg;
  $(id).setAttribute('aria-invalid', String(!!msg));
  return !msg;
}
Object.keys(RULES).forEach((id) => {
  $(id).addEventListener('blur', () => { if ($(id).value) check(id); });
  $(id).addEventListener('input', () => { if ($(id).getAttribute('aria-invalid') === 'true') check(id); });
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  $('done').textContent = '';
  const bad = Object.keys(RULES).filter((id) => !check(id));
  if (bad.length) { $(bad[0]).focus(); return; }
  // TODO: send new FormData(form) to your form service, then show a real confirmation.
  $('done').textContent = 'This is a demo, so nothing was sent. Connect the form in script.js to receive requests.';
});

// ---------- Roof choice carries into the quote ----------
document.querySelectorAll('input[name=roofpick]').forEach((r) => {
  const sync = () => { if (r.checked) { $('pick').textContent = r.dataset.name; $('roof-choice').value = r.dataset.name; } };
  r.addEventListener('change', sync); sync();
});
