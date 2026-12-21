import { esc, icon } from './ui.js';
import { panel } from './pieces.js';

// Keep sheets above the shop (native dialog focus trap and Escape handling).
// Only one confirmation at a time. Navigation can discard a pending read,
// but never silently abandon a write after the user has approved it.
export class Dialogs {
  constructor() {
    this.el = document.querySelector('#modal');
    this.toast = document.querySelector('#toast');
    this.tick = 0;
    this.back = [];
    this.locked = false;
    this.el.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.close();
    });
    let pressed = false;
    this.el.addEventListener('pointerdown', (e) => {
      pressed = e.target === this.el;
    });
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el && pressed) this.close();
      pressed = false;
    });
    this.el.addEventListener('input', () => this.clearMessage());
  }
  get open() {
    return this.el.open;
  }
  $ = (selector) => this.el.querySelector(selector);
  show(content, props = {}) {
    if (!this.open) this.back = [];
    else if (props.push && this.model) this.back.push({ ...this.model, scroll: this.el.scrollTop });
    if (props.reset) this.back = [];
    this.model = { content, props };
    const html =
      typeof content === 'function' ? content(this.back.length ? 'previous' : undefined) : content;
    const id = ++this.tick;
    clearTimeout(this.timer);
    this.toast.hidden = true;
    this.el.innerHTML = html;
    if (!this.open) this.el.showModal();
    this.el.scrollTop = props.scroll || 0;
    (this.$('[data-first-focus]') ?? this.$('#dialog-title'))?.focus({ preventScroll: true });
    this.onRender?.();
    return id;
  }
  previous() {
    if (this.locked) return;
    const last = this.back.pop();
    if (!last) return this.close();
    this.show(last.content, { ...last.props, push: false, reset: false, scroll: last.scroll });
  }
  close(force = false) {
    if (this.locked && !force) return;
    if (!this.open) return;
    this.tick++;
    this.el.close();
    this.el.replaceChildren();
    this.back = [];
    this.model = null;
    this.onClose?.();
  }
  clearMessage() {
    const node = this.$('.panel-message');
    if (node) node.hidden = true;
  }
  message(message, error = false) {
    clearTimeout(this.timer);
    if (this.open) {
      const node = this.$('.panel-message');
      if (!node) return;
      node.hidden = false;
      node.dataset.status = error ? 'error' : 'success';
      node.textContent = message;
      if (!error) this.timer = setTimeout(() => this.clearMessage(), 3000);
    } else {
      this.toast.hidden = false;
      this.toast.innerHTML = icon(error ? 'info' : 'check') + `<span>${esc(message)}</span>`;
      this.timer = setTimeout(
        () => {
          this.toast.hidden = true;
        },
        error ? 5400 : 3300,
      );
    }
  }
  async read(title, loader) {
    const token = this.show(
      (back) =>
        panel(
          title,
          '<div class="busy-panel"><span class="loader"></span><span>Checking signatures…</span></div>',
          { back },
        ),
      { push: true },
    );
    try {
      const content = await loader();
      if (token === this.tick) this.show(content);
    } catch (e) {
      if (token === this.tick)
        this.show((back) => panel(title, `<p>${esc(e.message)}</p>`, { back }));
    }
  }
  async write(button, job) {
    if (this.locked) return;
    if (this.open) this.clearMessage();
    this.locked = true;
    const panel = this.$('.panel');
    const active = panel
      ? [...panel.querySelectorAll('button:enabled,input:enabled,select:enabled')]
      : [];
    button?.setAttribute('aria-busy', 'true');
    panel?.setAttribute('aria-busy', 'true');
    active.forEach((btn) => (btn.disabled = true));
    try {
      return await job();
    } catch (err) {
      this.message(err.message || 'Confirmation failed. Check the latest record.', true);
    } finally {
      this.locked = false;
      button?.removeAttribute('aria-busy');
      panel?.removeAttribute('aria-busy');
      active.forEach((btn) => (btn.disabled = false));
      if (button?.isConnected && document.activeElement === document.body)
        button.focus({ preventScroll: true });
    }
  }
}
export async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const before = document.activeElement;
    const t = document.createElement('textarea');
    t.style.cssText = 'position:fixed;left:-3000px;top:0;opacity:0';
    t.value = value;
    ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).appendChild(t);
    t.focus();
    t.select();
    const copied = document.execCommand('copy');
    t.remove();
    before?.focus({ preventScroll: true });
    if (!copied) throw Error('Clipboard unavailable. Select the text and copy it manually.');
  }
}
