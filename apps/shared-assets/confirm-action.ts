export type ConfirmActionOptions = {
  title?: string;
  confirmLabel?: string;
  variant?: 'default' | 'danger';
};

export function confirmAction(message: string, options: ConfirmActionOptions = {}): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    const content = document.createElement('div');
    const heading = document.createElement('div');
    const icon = document.createElement('span');
    const text = document.createElement('div');
    const title = document.createElement('h2');
    const description = document.createElement('p');
    const form = document.createElement('form');
    const destructive = options.variant === 'danger';

    title.textContent = options.title || 'Confirm action';
    title.id = 'medigo-confirm-title';
    description.textContent = message;
    description.id = 'medigo-confirm-description';
    icon.textContent = destructive ? '!' : '?';
    icon.setAttribute('aria-hidden', 'true');
    dialog.className = 'medigo-confirm-dialog';
    dialog.setAttribute('aria-labelledby', title.id);
    dialog.setAttribute('aria-describedby', description.id);
    Object.assign(dialog.style, {
      width: 'min(440px, calc(100% - 32px))',
      maxWidth: 'calc(100% - 32px)',
      boxSizing: 'border-box',
      border: '1px solid GrayText',
      borderRadius: '18px',
      padding: '0',
      background: 'Canvas',
      color: 'CanvasText',
      colorScheme: 'light dark',
      boxShadow: '0 24px 72px rgba(13, 35, 25, .24)',
    });
    Object.assign(content.style, { padding: '26px' });
    Object.assign(heading.style, { display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '14px' });
    Object.assign(icon.style, {
      display: 'grid',
      width: '42px',
      height: '42px',
      flex: 'none',
      placeItems: 'center',
      borderRadius: '13px',
      background: destructive ? '#fff0ee' : '#eaf4ed',
      color: destructive ? '#b42318' : '#26735c',
      fontSize: '22px',
      fontWeight: '800',
    });
    Object.assign(title.style, { margin: '0', fontSize: '20px', lineHeight: '1.3', letterSpacing: '-.02em' });
    Object.assign(description.style, { margin: '0 0 24px', color: 'GrayText', fontSize: '14px', lineHeight: '1.6' });
    Object.assign(form.style, {
      display: 'flex',
      justifyContent: 'flex-end',
      gap: '10px',
      paddingTop: '16px',
      borderTop: '1px solid color-mix(in srgb, CanvasText 14%, transparent)',
    });

    form.method = 'dialog';
    for (const [label, value] of [['Cancel', 'cancel'], [options.confirmLabel || 'Confirm', 'confirm']]) {
      const button = document.createElement('button');
      button.type = 'submit';
      button.value = value;
      button.textContent = label;
      button.autofocus = value === 'cancel';
      Object.assign(button.style, {
        minHeight: '40px',
        padding: '0 16px',
        border: value === 'confirm' ? '1px solid transparent' : '1px solid GrayText',
        borderRadius: '9px',
        background: value === 'confirm' ? (destructive ? '#b42318' : '#26735c') : 'Canvas',
        color: value === 'confirm' ? '#fff' : 'CanvasText',
        font: 'inherit',
        fontSize: '13px',
        fontWeight: '700',
        cursor: 'pointer',
      });
      form.append(button);
    }

    text.append(title);
    heading.append(icon, text);
    content.append(heading, description, form);
    dialog.append(content);
    if (!document.getElementById('medigo-confirm-dialog-style')) {
      const style = document.createElement('style');
      style.id = 'medigo-confirm-dialog-style';
      style.textContent = '.medigo-confirm-dialog::backdrop{background:rgba(15,23,42,.48);backdrop-filter:blur(3px)}';
      document.head.append(style);
    }

    const opener = document.activeElement;
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      resolve(dialog.returnValue === 'confirm');
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}
