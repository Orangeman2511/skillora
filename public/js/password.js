// Password rules (same rules are enforced on the server), strength meter and show/hide eye.
export const RULES = [
  ['len', 'At least 8 characters', (p) => p.length >= 8],
  ['upper', 'A capital letter (A-Z)', (p) => /[A-Z]/.test(p)],
  ['lower', 'A small letter (a-z)', (p) => /[a-z]/.test(p)],
  ['num', 'A number (0-9)', (p) => /\d/.test(p)],
  ['sym', 'A symbol (!@#$…)', (p) => /[^A-Za-z0-9]/.test(p)],
];
const COMMON = /^(password|12345678|qwerty|abc12345|iloveyou|admin123|welcome1|india123)/i;

export function check(p) {
  const passed = RULES.filter(([, , t]) => t(p)).map(([k]) => k);
  let score = passed.length;                       // 0-5
  if (p.length >= 12) score += 1;                  // long passwords get a bonus
  if (COMMON.test(p)) score = Math.min(score, 1);  // very common passwords are always weak
  const ok = passed.length === RULES.length && !COMMON.test(p);
  const level = !p ? 0 : score <= 2 ? 1 : score <= 4 ? 2 : score === 5 ? 3 : 4;
  return { ok, passed, level, label: ['', 'Weak', 'Fair', 'Good', 'Strong'][level] };
}
const COLORS = ['var(--ink-faint)', 'var(--red)', 'var(--amber)', 'var(--blue)', 'var(--green)'];

/** Live meter under a password input. Returns a function that tells whether the password is valid. */
export function attachMeter(input, box) {
  box.innerHTML = `<div class="pw-label"><span>Password strength</span><b>Type a password</b></div>
    <div class="pw-bar"><i></i><i></i><i></i><i></i></div>
    <ul class="pw-rules">${RULES.map(([k, label]) => `<li data-k="${k}">${label}</li>`).join('')}</ul>`;
  const update = () => {
    const r = check(input.value);
    const b = box.querySelector('.pw-label b');
    b.textContent = input.value ? r.label + (COMMON.test(input.value) ? ' (too common)' : '') : 'Type a password';
    box.style.setProperty('--lvl', COLORS[r.level]);
    box.querySelectorAll('.pw-bar i').forEach((i, n) => { i.style.background = n < r.level ? COLORS[r.level] : ''; });
    box.querySelectorAll('.pw-rules li').forEach(li => li.classList.toggle('ok', r.passed.includes(li.dataset.k)));
  };
  input.addEventListener('input', update);
  update();
  return () => check(input.value);
}

/** Every .eye button toggles its password field between hidden and visible. */
export function initEyes(root = document) {
  root.querySelectorAll('.eye').forEach(btn => {
    if (btn.dataset.ready) return;
    btn.dataset.ready = '1';
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.for);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.classList.toggle('on', show);
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      btn.title = show ? 'Hide password' : 'Show password';
      input.focus({ preventScroll: true });
      const end = input.value.length; try { input.setSelectionRange(end, end); } catch { /* ignore */ }
    });
  });
}

export const firstProblem = (p) => RULES.find(([, , t]) => !t(p))?.[1];
