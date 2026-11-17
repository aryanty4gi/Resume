// Demo reel mode: open the site with ?demo in the address and it plays itself — a scripted
// cursor shows off the eye-follow, the page scrolls through every section, captions explain
// what is happening, and it ends on a title card. Made for screen-recording a clean,
// hands-free ~35 second clip.
//
//   ?demo        waits for you to press Space (start your screen recording first)
//   ?demo=auto   starts by itself as soon as the page has loaded
//
// Nothing here runs for normal visitors; main.js only loads this file when ?demo is present.

const LIVE_URL = 'aryan-resume.vercel.app';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(r));

/* ───────── On-screen pieces ───────── */

const style = document.createElement('style');
style.textContent = `
  .demo-on, .demo-on * { cursor: none !important; }
  .demo-cursor {
    position: fixed; left: 0; top: 0; z-index: 400; pointer-events: none;
    width: 26px; height: 26px; margin: -13px 0 0 -13px; border-radius: 50%;
    border: 1.5px solid rgba(244, 241, 234, 0.9);
    background: rgba(255, 217, 179, 0.28);
    box-shadow: 0 0 0 6px rgba(255, 217, 179, 0.12), 0 2px 10px rgba(0, 0, 0, 0.25);
    opacity: 0; transition: opacity 0.4s ease;
  }
  .demo-cursor::after {
    content: ''; position: absolute; inset: 9px; border-radius: 50%; background: #ffd9b3;
  }
  .demo-caption {
    position: fixed; left: 50%; bottom: 8.5vh; z-index: 390; pointer-events: none;
    transform: translate(-50%, 14px);
    padding: 12px 22px; border-radius: 999px;
    font: 500 clamp(14px, 1.35vw, 19px)/1.2 'Helvetica Neue', system-ui, sans-serif;
    letter-spacing: 0.02em; white-space: nowrap; color: #f4f1ea;
    background: rgba(10, 14, 22, 0.72);
    border: 1px solid rgba(244, 241, 234, 0.16);
    backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
    opacity: 0; transition: opacity 0.45s ease, transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .demo-caption.show { opacity: 1; transform: translate(-50%, 0); }
  .demo-start {
    position: fixed; inset: 0; z-index: 420; display: grid; place-items: center;
    background: rgba(10, 14, 22, 0.55); color: #f4f1ea; text-align: center;
    font: 500 18px/1.6 'Helvetica Neue', system-ui, sans-serif; letter-spacing: 0.04em;
    transition: opacity 0.4s ease;
  }
  .demo-start b { display: block; font-size: 30px; letter-spacing: 0.02em; margin-bottom: 6px; }
  .demo-start kbd {
    display: inline-block; padding: 2px 12px; margin: 0 4px; border-radius: 8px;
    border: 1px solid rgba(244, 241, 234, 0.4); font: inherit; background: rgba(244, 241, 234, 0.08);
  }
  .demo-end {
    position: fixed; inset: 0; z-index: 410; display: grid; place-items: center; text-align: center;
    /* Just short of opaque: a fully opaque full-screen layer dropped its text in testing. */
    background: rgba(10, 14, 22, 0.97); color: #f4f1ea; opacity: 0; pointer-events: none;
    transition: opacity 0.9s ease;
  }
  .demo-end.show { opacity: 1; }
  .demo-end .de-live {
    display: inline-flex; align-items: center; gap: 10px;
    font: 500 13px/1 'Helvetica Neue', system-ui, sans-serif; letter-spacing: 0.3em; text-transform: uppercase;
    color: #ffd9b3;
  }
  .demo-end .de-live::before {
    content: ''; width: 9px; height: 9px; border-radius: 50%; background: #7ee0a0;
    box-shadow: 0 0 0 5px rgba(126, 224, 160, 0.18);
  }
  .demo-end h2 {
    margin: 22px 0 6px; font: 400 clamp(54px, 9vw, 132px)/1 'Mansalva', cursive; letter-spacing: 0.01em;
  }
  .demo-end p { font: 500 clamp(15px, 1.5vw, 21px)/1.4 'Cormorant Upright', serif; color: rgba(244, 241, 234, 0.75); }
  .demo-end .de-url {
    display: inline-block; margin-top: 30px; padding: 13px 26px; border-radius: 999px;
    border: 1px solid rgba(255, 217, 179, 0.5); color: #ffd9b3;
    font: 500 clamp(15px, 1.5vw, 20px)/1 'Helvetica Neue', system-ui, sans-serif; letter-spacing: 0.06em;
  }
  .demo-end > div { transform: translateY(14px); transition: transform 1.1s cubic-bezier(0.22, 1, 0.36, 1); }
  .demo-end.show > div { transform: none; }
`;
document.head.appendChild(style);

const cursor = Object.assign(document.createElement('div'), { className: 'demo-cursor' });
const caption = Object.assign(document.createElement('div'), { className: 'demo-caption' });
const end = Object.assign(document.createElement('div'), { className: 'demo-end' });
end.innerHTML = `<div>
  <span class="de-live">Live now</span>
  <h2>Aryan Tyagi</h2>
  <p>Full-Stack AI Developer · a resume that looks back at you</p>
  <span class="de-url">${LIVE_URL}</span>
</div>`;
document.body.append(cursor, caption, end);

/* ───────── Scripted cursor ───────── */

const pos = { x: innerWidth * 0.5, y: innerHeight * 0.45 };

function place(x, y) {
  pos.x = x; pos.y = y;
  cursor.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  // The stage listens for real pointer events, so feed it synthetic ones.
  window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true }));
}

// Glide to a point given as fractions of the viewport.
async function glide(fx, fy, ms) {
  const x0 = pos.x, y0 = pos.y, x1 = fx * innerWidth, y1 = fy * innerHeight;
  const start = performance.now();
  for (;;) {
    const t = Math.min(1, (performance.now() - start) / ms);
    const e = ease(t);
    place(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e);
    if (t >= 1) break;
    await frame();
  }
}

/* ───────── Scrolling and captions ───────── */

async function scrollToY(target, ms) {
  const from = scrollY;
  const start = performance.now();
  for (;;) {
    const t = Math.min(1, (performance.now() - start) / ms);
    scrollTo(0, from + (target - from) * ease(t));
    place(pos.x, pos.y); // keep the stage's pointer fresh while the page moves
    if (t >= 1) break;
    await frame();
  }
}

// Constant-speed scroll, for the sideways gallery.
async function scrollLinear(target, ms) {
  const from = scrollY;
  const start = performance.now();
  for (;;) {
    const t = Math.min(1, (performance.now() - start) / ms);
    scrollTo(0, from + (target - from) * t);
    if (t >= 1) break;
    await frame();
  }
}

async function say(text) {
  caption.classList.remove('show');
  if (!text) return;
  await wait(260);
  caption.textContent = text;
  caption.classList.add('show');
}

const pageY = (el) => el.getBoundingClientRect().top + scrollY;

/* ───────── The reel ───────── */

async function play() {
  document.documentElement.style.scrollBehavior = 'auto';
  document.body.classList.add('demo-on');
  scrollTo(0, 0);
  place(innerWidth * 0.5, innerHeight * 0.42);
  await wait(500);
  cursor.style.opacity = '1';

  // 1. Hero: the eyes follow the cursor
  say('My resume follows your cursor 👀');
  await glide(0.16, 0.3, 1100);
  await glide(0.84, 0.26, 1500);
  await glide(0.74, 0.74, 1000);
  await glide(0.3, 0.6, 1100);
  await glide(0.5, 0.34, 800);

  // 2. Resume: one camera stop per entry
  say('Scroll, and the camera moves with you');
  const entries = [...document.querySelectorAll('.tl-entry')];
  const spots = [[0.62, 0.3], [0.2, 0.45], [0.58, 0.62], [0.22, 0.3], [0.5, 0.5]];
  for (let i = 0; i < entries.length; i++) {
    const [fx, fy] = spots[i % spots.length];
    await Promise.all([
      scrollToY(pageY(entries[i]) - innerHeight * 0.28, 1500),
      glide(fx, fy, 1500),
    ]);
    if (i === 1) say('A new pose for every chapter');
    if (i === 3) say('Built with three.js — no framework, no build step');
    await glide(fx + 0.1, fy - 0.08, 700);
    await glide(fx - 0.04, fy + 0.06, 700);
  }

  // 3. Works: vertical scroll becomes a sideways gallery
  say('Projects, community, toolkit');
  const gallery = document.querySelector('#gallery');
  await Promise.all([scrollToY(pageY(gallery), 1700), glide(0.4, 0.5, 1700)]);
  const bottom = pageY(gallery) + gallery.offsetHeight - innerHeight;
  await Promise.all([
    scrollLinear(bottom, 7200),
    (async () => { await glide(0.55, 0.42, 2400); await glide(0.45, 0.6, 2400); await glide(0.6, 0.5, 2400); })(),
  ]);
  await wait(500);

  // 4. Title card
  say('');
  cursor.style.opacity = '0';
  end.classList.add('show');
  document.title = 'demo-finished';
}

/* ───────── Start ───────── */

export async function initDemo(mode) {
  // Wait for the stage to be on screen before doing anything.
  while (!document.body.classList.contains('is-ready')) await wait(100);
  await document.fonts?.ready;

  if (mode === 'auto') {
    await wait(900);
    return play();
  }

  const start = Object.assign(document.createElement('div'), { className: 'demo-start' });
  start.innerHTML = `<div><b>Demo reel</b>Start your screen recording, then press <kbd>Space</kbd><br>
    It plays for about 35 seconds and ends on a title card.</div>`;
  document.body.appendChild(start);
  await new Promise((resolve) => {
    const onKey = (e) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      removeEventListener('keydown', onKey);
      resolve();
    };
    addEventListener('keydown', onKey);
  });
  start.style.opacity = '0';
  await wait(450);
  start.remove();
  await wait(700);
  play();
}
