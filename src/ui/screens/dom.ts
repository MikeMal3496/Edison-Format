// Minimal DOM helpers and shared UI widgets for the app shell (no framework).
import { haptic } from '../haptics';

export type Child = Node | string | number | null | undefined | false | Child[];
type Handler = (ev: any) => void;
export interface Props {
  class?: string | (string | false | null | undefined)[];
  style?: string | Partial<Record<string, string | number>>;
  dataset?: Record<string, string>;
  [k: string]: unknown;
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) applyProps(el, props);
  append(el, children);
  return el;
}

function applyProps(el: HTMLElement, props: Props) {
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') {
      el.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : String(v);
    } else if (k === 'style') {
      if (typeof v === 'string') el.style.cssText = v;
      else for (const [sk, sv] of Object.entries(v as Record<string, unknown>)) if (sv != null) el.style.setProperty(sk.startsWith('--') ? sk : kebab(sk), String(sv));
    } else if (k === 'dataset') {
      Object.assign(el.dataset, v);
    } else if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v as Handler);
    } else if (k === 'html') {
      el.innerHTML = String(v);
    } else if (k in el && typeof v !== 'string') {
      (el as any)[k] = v;
    } else if (v === true) {
      el.setAttribute(k, '');
    } else {
      el.setAttribute(k, String(v));
    }
  }
}

function kebab(s: string) {
  return s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
}

export function append(el: Node, children: Child[]) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function clear(el: Element) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function svg(markup: string, cls = 'icon'): HTMLElement {
  const span = document.createElement('span');
  span.className = cls;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = markup;
  return span;
}

// --------------------------------------------------------------- icons
const I = (body: string, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

// Icons: Lucide (https://lucide.dev, ISC licence), inlined so they work offline and cost no request.
export const ICONS = {
  swords: I('<path d="m13 19 6-6"/><path d="M14.5 17.5 3.586 6.586A2 2 0 0 1 3 5.172V3h2.172a2 2 0 0 1 1.414.586L17.5 14.5"/><path d="m14.828 6.172 2.586-2.586A2 2 0 0 1 18.828 3H21v2.172a2 2 0 0 1-.586 1.414l-2.586 2.586"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="m5 14 4 4"/><path d="m5 21-2-2"/><path d="M7.5 16.5 4 20"/>'),
  trophy: I('<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>'),
  cards: I('<path d="M7 2h10"/><path d="M5 6h14"/><rect width="18" height="12" x="3" y="10" rx="2"/>'),
  book: I('<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>'),
  palette: I('<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>'),
  gear: I('<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>'),
  scroll: I('<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>'),
  eye: I('<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>'),
  search: I('<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>'),
  back: I('<path d="m15 18-6-6 6-6"/>'),
  plus: I('<path d="M5 12h14"/><path d="M12 5v14"/>'),
  minus: I('<path d="M5 12h14"/>'),
  x: I('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  check: I('<path d="M20 6 9 17l-5-5"/>'),
  copy: I('<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>'),
  trash: I('<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
  save: I('<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>'),
  edit: I('<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>'),
  download: I('<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>'),
  upload: I('<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>'),
  shuffle: I('<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>'),
  sort: I('<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>'),
  play: I('<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>'),
  chevron: I('<path d="m9 18 6-6-6-6"/>'),
  home: I('<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  robot: I('<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>'),
  user: I('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  dice: I('<rect width="12" height="12" x="2" y="10" rx="2" ry="2"/><path d="m17.92 14 3.5-3.5a2.24 2.24 0 0 0 0-3l-5-4.92a2.24 2.24 0 0 0-3 0L10 6"/><path d="M6 18h.01"/><path d="M10 14h.01"/><path d="M15 6h.01"/><path d="M18 9h.01"/>'),
  flag: I('<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>'),
  bracket: I('<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>'),
  store: I('<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>'),
  swap: I('<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>'),
  list: I('<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>'),
  grid: I('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>'),
  hand: I('<path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>'),
  bolt: I('<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>'),
  info: I('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'),
  warn: I('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>'),
  crown: I('<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>'),
  medal: I('<path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><path d="M11 12 5.12 2.2"/><path d="m13 12 5.88-9.8"/><path d="M8 7h8"/><circle cx="12" cy="17" r="5"/><path d="M12 18v-2h-.5"/>'),
  refresh: I('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'),
  clipboard: I('<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>'),
  door: I('<path d="M10 21H2"/><path d="M10 3H7a2 2 0 0 0-2 2v16"/><path d="M14 12h.01"/><path d="M19 21V5a2 2 0 0 0-1.675-1.974l-6.163-1.013A1 1 0 0 0 10 3v18a1 1 0 0 0 1.124.992z"/><path d="M22 21h-3"/>'),
  keyboard: I('<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>'),
  music: I('<path d="M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19"/><circle cx="18" cy="16" r="3"/><circle cx="6" cy="19" r="3"/>'),
};


export function icon(name: keyof typeof ICONS, cls = 'icon') {
  return svg(ICONS[name], cls);
}

// --------------------------------------------------------------- buttons & controls

export function button(
  label: Child,
  onClick: (ev: MouseEvent) => void,
  opts: { variant?: 'primary' | 'ghost' | 'danger' | 'subtle' | 'gold'; icon?: keyof typeof ICONS; small?: boolean; title?: string; disabled?: boolean; cls?: string } = {},
) {
  const b = h(
    'button',
    {
      type: 'button',
      class: ['ui-btn', opts.variant && `ui-btn-${opts.variant}`, opts.small && 'ui-btn-sm', opts.cls],
      title: opts.title,
      'aria-label': opts.title,
      onclick: (e: MouseEvent) => {
        if (b.disabled) return;
        haptic('selection');
        onClick(e);
      },
    },
    opts.icon ? icon(opts.icon) : null,
    label != null && label !== '' ? h('span', { class: 'ui-btn-label' }, label) : null,
  );
  if (opts.disabled) b.disabled = true;
  return b;
}

/** Segmented control (radio group). */
export function segmented<T extends string | number>(
  options: { value: T; label: string; hint?: string }[],
  value: T,
  onChange: (v: T) => void,
  ariaLabel = 'Options',
) {
  const wrap = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': ariaLabel });
  let cur = value;
  const btns = options.map((o) => {
    const b = h(
      'button',
      {
        type: 'button',
        class: 'seg-btn',
        role: 'radio',
        title: o.hint,
        onclick: () => {
          haptic('selection');
          set(o.value, true);
        },
        onkeydown: (e: KeyboardEvent) => {
          const i = options.findIndex((x) => x.value === cur);
          let ni = -1;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ni = (i + 1) % options.length;
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ni = (i - 1 + options.length) % options.length;
          if (ni >= 0) {
            e.preventDefault();
            set(options[ni].value, true);
            btns[ni].focus();
          }
        },
      },
      o.label,
    );
    return b;
  });
  const set = (v: T, fire: boolean) => {
    cur = v;
    btns.forEach((b, i) => {
      const on = options[i].value === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    if (fire) onChange(v);
  };
  set(value, false);
  append(wrap, btns);
  return Object.assign(wrap, { setValue: (v: T) => set(v, false) });
}

export function toggle(checked: boolean, onChange: (v: boolean) => void, label = '') {
  const input = h('input', { type: 'checkbox', class: 'toggle-input', 'aria-label': label });
  input.checked = checked;
  input.addEventListener('change', () => {
    haptic('selection');
    onChange(input.checked);
  });
  return h('label', { class: 'toggle' }, input, h('span', { class: 'toggle-track' }, h('span', { class: 'toggle-thumb' })));
}

export function field(label: string, control: Node, hint?: string) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint ? h('span', { class: 'field-hint' }, hint) : null);
}

export function select<T extends string>(options: { value: T; label: string }[], value: T, onChange: (v: T) => void, aria = '') {
  const s = h('select', { class: 'select', 'aria-label': aria });
  for (const o of options) {
    const opt = h('option', { value: o.value }, o.label);
    if (o.value === value) opt.selected = true;
    s.appendChild(opt);
  }
  s.addEventListener('change', () => onChange(s.value as T));
  return s;
}

export function panel(title: Child, ...children: Child[]) {
  return h('section', { class: 'panel' }, title ? h('header', { class: 'panel-head' }, h('h2', { class: 'panel-title' }, title)) : null, h('div', { class: 'panel-body' }, ...children));
}

export function badge(text: string, kind = '') {
  return h('span', { class: ['badge', kind && `badge-${kind}`] }, text);
}

// --------------------------------------------------------------- overlays

let toastHost: HTMLElement | null = null;
export function toast(msg: string, kind: 'info' | 'success' | 'error' | 'gold' = 'info', ms = 2600) {
  if (!toastHost || !toastHost.isConnected) {
    toastHost = h('div', { class: 'ui-toast-host', role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(toastHost);
  }
  const t = h('div', { class: ['ui-toast', `ui-toast-${kind}`] }, msg);
  // keep at most two toasts on screen
  while (toastHost.children.length >= 2) toastHost.firstElementChild!.remove();
  toastHost.appendChild(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => {
    t.classList.remove('in');
    t.classList.add('out');
    setTimeout(() => t.remove(), 400);
  }, ms);
}

export interface ModalHandle {
  el: HTMLElement;
  close: () => void;
}

/** Generic modal. Escape closes unless `dismissable` is false. */
export function modal(
  title: Child,
  body: Child,
  actions: { label: string; variant?: 'primary' | 'ghost' | 'danger' | 'gold'; onClick?: (m: ModalHandle) => void | boolean; icon?: keyof typeof ICONS }[] = [],
  opts: { dismissable?: boolean; wide?: boolean; onClose?: () => void; cls?: string } = {},
): ModalHandle {
  const prevFocus = document.activeElement as HTMLElement | null;
  const dismissable = opts.dismissable !== false;
  const backdrop = h('div', { class: ['modal-backdrop', opts.cls] });
  const box = h('div', { class: ['modal', opts.wide && 'modal-wide'], role: 'dialog', 'aria-modal': 'true' });
  const close = () => {
    backdrop.classList.add('out');
    document.removeEventListener('keydown', onKey, true);
    setTimeout(() => backdrop.remove(), 220);
    opts.onClose?.();
    prevFocus?.focus?.();
  };
  const handle: ModalHandle = { el: box, close };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && dismissable) {
      e.stopPropagation();
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      const f = [...box.querySelectorAll<HTMLElement>('button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled'));
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  document.addEventListener('keydown', onKey, true);
  if (dismissable) backdrop.addEventListener('mousedown', (e) => e.target === backdrop && close());
  append(box, [
    title ? h('header', { class: 'modal-head' }, h('h2', null, title), dismissable ? button('', close, { variant: 'subtle', icon: 'x', title: 'Close', cls: 'modal-x' }) : null) : null,
    h('div', { class: 'modal-body' }, body),
    actions.length
      ? h(
          'footer',
          { class: 'modal-foot' },
          actions.map((a) =>
            button(
              a.label,
              () => {
                const r = a.onClick?.(handle);
                if (r !== false) close();
              },
              { variant: a.variant ?? 'ghost', icon: a.icon },
            ),
          ),
        )
      : null,
  ]);
  backdrop.appendChild(box);
  document.body.appendChild(backdrop);
  requestAnimationFrame(() => {
    backdrop.classList.add('in');
    const primary = box.querySelector<HTMLElement>('.modal-foot .ui-btn-primary, .modal-foot .ui-btn-gold, .modal-foot .ui-btn-danger') ?? box.querySelector<HTMLElement>('input,button');
    primary?.focus();
  });
  return handle;
}

export function confirmDialog(title: string, message: string, okLabel = 'Confirm', danger = false): Promise<boolean> {
  return new Promise((res) => {
    let done = false;
    modal(
      title,
      h('p', { class: 'modal-text' }, message),
      [
        { label: 'Cancel', variant: 'ghost', onClick: () => void ((done = true), res(false)) },
        { label: okLabel, variant: danger ? 'danger' : 'primary', onClick: () => void ((done = true), res(true)) },
      ],
      { onClose: () => !done && res(false) },
    );
  });
}

export function promptDialog(title: string, label: string, initial = '', okLabel = 'OK', opts: { maxLength?: number; hint?: string; test?: string } = {}): Promise<string | null> {
  return new Promise((res) => {
    let done = false;
    const input = h('input', { class: 'input', type: 'text', value: initial, maxlength: opts.maxLength ?? 48, 'aria-label': label, 'data-test': opts.test });
    const m = modal(
      title,
      field(label, input, opts.hint),
      [
        { label: 'Cancel', onClick: () => void ((done = true), res(null)) },
        { label: okLabel, variant: 'primary', onClick: () => void ((done = true), res(input.value.trim() || null)) },
      ],
      { onClose: () => !done && res(null) },
    );
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        done = true;
        res(input.value.trim() || null);
        m.close();
      }
    });
    setTimeout(() => {
      input.focus();
      input.select();
    }, 30);
  });
}

/** Choose between options; resolves with the chosen index (never rejects; not dismissable). */
export function choiceDialog(title: string, message: Child, choices: { label: string; variant?: 'primary' | 'ghost' | 'gold'; icon?: keyof typeof ICONS }[]): Promise<number> {
  return new Promise((res) => {
    modal(
      title,
      typeof message === 'string' ? h('p', { class: 'modal-text' }, message) : message,
      choices.map((c, i) => ({ label: c.label, variant: c.variant, icon: c.icon, onClick: () => res(i) })),
      { dismissable: false },
    );
  });
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function pct(n: number) {
  return (n * 100).toFixed(1) + '%';
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
export const yieldToUI = () => new Promise<void>((r) => setTimeout(r, 0));
