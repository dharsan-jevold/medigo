import type { BrandedEmailTemplateInput } from './transactional-email.service';

const BRAND_URL = 'https://ziviplus.com';
const MASCOT_URL = `${BRAND_URL}/medigo-logo.png`;
const SUPPORT_EMAIL = 'support@ziviplus.com';

function escapeHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] || character);
}

function eventStyle(badge: string): { icon: string; accent: string; tint: string; label: string } {
  switch (badge) {
    case 'Payment Failed': return { icon: '!', accent: '#B42318', tint: '#FFF1F0', label: 'Payment alert' };
    case 'Order Cancelled': return { icon: '×', accent: '#B42318', tint: '#FFF1F0', label: 'Cancellation' };
    case 'Verification Code': return { icon: '🛡', accent: '#256B4A', tint: '#EDF7F1', label: 'Secure verification' };
    case 'Password Recovery': return { icon: '🔑', accent: '#256B4A', tint: '#EDF7F1', label: 'Account security' };
    case 'Security Notice': return { icon: '✓', accent: '#256B4A', tint: '#EDF7F1', label: 'Account security' };
    case 'Quotation Ready': return { icon: '₹', accent: '#256B4A', tint: '#EDF7F1', label: 'Quotation' };
    case 'Order Delivered': return { icon: '📦', accent: '#23820E', tint: '#F0F9EB', label: 'Delivery complete' };
    case 'Refund Completed': return { icon: '↩', accent: '#23820E', tint: '#F0F9EB', label: 'Refund complete' };
    default: return { icon: '✓', accent: '#23820E', tint: '#F0F9EB', label: badge || 'ZiviPlus update' };
  }
}

export function renderZiviPlusEmailTemplate(input: BrandedEmailTemplateInput): { html: string; text: string } {
  const style = eventStyle(input.badgeText || '');
  const details = (input.details || []).filter((row) => row.value != null && String(row.value).trim());
  const rows = details.map((row, index) => `
    <tr><td style="padding:12px 16px;${index ? 'border-top:1px solid #E7EEE7;' : ''}font:14px Arial,sans-serif;color:#56645A;">${escapeHtml(row.label)}</td>
    <td align="right" style="padding:12px 16px;${index ? 'border-top:1px solid #E7EEE7;' : ''}font:bold 15px Arial,sans-serif;color:#14251A;">${escapeHtml(row.value)}</td></tr>`).join('');
  const detailsBlock = rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;border:1px solid #E1EBE1;border-radius:12px;background:#FAFCFA;border-collapse:separate;table-layout:fixed;overflow-wrap:break-word;">${rows}</table>` : '';
  const highlightBlock = input.highlightValue ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;border:1px solid #C5E9BA;border-radius:12px;background:#F2FAEF;"><tr><td align="center" style="padding:18px 12px;">
    <div style="font:bold 12px Arial,sans-serif;letter-spacing:1px;text-transform:uppercase;color:#32741E;">${escapeHtml(input.highlightLabel || 'Important information')}</div>
    <div style="padding-top:8px;font:bold 30px 'Courier New',monospace;letter-spacing:5px;color:#16291A;">${escapeHtml(input.highlightValue)}</div>
    </td></tr></table>` : '';
  const progressBlock = input.badgeText === 'Order Confirmed' ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#F2FAEF;border-radius:10px;"><tr>
    <td align="center" style="padding:14px 4px;font:bold 12px Arial,sans-serif;color:#23820E;">✓ Confirmed</td>
    <td align="center" style="padding:14px 4px;font:12px Arial,sans-serif;color:#617367;">→ Preparing</td>
    <td align="center" style="padding:14px 4px;font:12px Arial,sans-serif;color:#617367;">→ Delivery</td>
    </tr></table>` : '';
  const ctaBlock = input.ctaLabel && input.ctaUrl ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 6px;"><tr><td align="center" bgcolor="${style.accent}" style="border-radius:10px;">
    <a href="${escapeHtml(input.ctaUrl)}" target="_blank" style="display:block;padding:16px 20px;font:bold 16px Arial,sans-serif;color:#FFFFFF;text-decoration:none;text-align:center;">${escapeHtml(input.ctaLabel)}</a>
    </td></tr></table>` : '';
  const body = input.paragraphs.map((paragraph) => `<p style="margin:0 0 13px;font:15px/1.55 Arial,sans-serif;color:#35463A;">${escapeHtml(paragraph)}</p>`).join('');
  const notice = input.secondaryNotice ? `<p style="margin:18px 0 0;padding:13px 15px;border-left:3px solid ${style.accent};background:#F7F9F7;font:13px/1.5 Arial,sans-serif;color:#526058;">${escapeHtml(input.secondaryNotice)}</p>` : '';
  const heroImage = input.badgeText === 'Welcome' ? `<img src="${MASCOT_URL}" width="132" height="132" alt="ZiviPlus scooter mascot" style="display:block;margin:0 auto 12px;border:0;max-width:100%;" />` : `<div style="width:48px;height:48px;margin:0 auto 12px;border-radius:24px;background:#FFFFFF;font:bold 28px/48px Arial,sans-serif;color:${style.accent};">${escapeHtml(style.icon)}</div>`;
  const year = new Date().getUTCFullYear();
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(input.title)}</title></head>
  <body style="margin:0;padding:0;background:#F3F7F2;color:#14251A;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;opacity:0;overflow:hidden;">${escapeHtml(input.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F7F2;"><tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:680px;table-layout:fixed;background:#FFFFFF;border:1px solid #E4ECE2;border-collapse:separate;border-radius:14px;">
  <tr><td style="padding:16px 26px;background:#FFFFFF;border-bottom:1px solid #E4ECE2;">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="52" valign="middle"><img src="${MASCOT_URL}" width="48" height="48" alt="ZiviPlus scooter mascot" style="display:block;border:0;width:48px;height:48px;"></td>
    <td valign="middle" style="padding-left:9px;font:bold 21px Arial,sans-serif;letter-spacing:1px;color:#165C2B;">ZIVIPLUS</td></tr></table>
  </td></tr>
  <tr><td align="center" style="padding:24px 24px 22px;background:${style.tint};border-bottom:1px solid #E4ECE2;">${heroImage}
    <div style="font:bold 11px Arial,sans-serif;letter-spacing:1.5px;text-transform:uppercase;color:${style.accent};">${escapeHtml(style.label)}</div>
    <h1 style="margin:8px 0 0;font:bold 25px/1.2 Arial,sans-serif;color:#14251A;">${escapeHtml(input.title)}</h1>
  </td></tr>
  <tr><td style="padding:26px 26px 28px;overflow-wrap:break-word;"><p style="margin:0 0 14px;font:bold 16px Arial,sans-serif;color:#14251A;">${escapeHtml(input.greeting)}</p>${body}${highlightBlock}${detailsBlock}${progressBlock}${ctaBlock}${notice}</td></tr>
  <tr><td style="padding:19px 26px;background:#F9FBF8;border-top:1px solid #E4ECE2;font:12px/1.5 Arial,sans-serif;color:#5D6A60;overflow-wrap:break-word;">
    <a href="${BRAND_URL}" style="color:#17622D;text-decoration:none;font-weight:bold;">ziviplus.com</a> &nbsp;·&nbsp; <a href="mailto:${SUPPORT_EMAIL}" style="color:#17622D;text-decoration:none;font-weight:bold;">${SUPPORT_EMAIL}</a><br>
    © ${year} ZiviPlus. This is an automated account or order notification.
  </td></tr></table></td></tr></table></body></html>`;
  const text = [
    `ZIVIPLUS — ${input.title}`, '', input.greeting, '', ...input.paragraphs,
    ...(input.highlightValue ? ['', `${input.highlightLabel || 'Important information'}: ${input.highlightValue}`] : []),
    ...(details.length ? ['', ...details.map((row) => `${row.label}: ${row.value}`)] : []),
    ...(input.ctaLabel && input.ctaUrl ? ['', `${input.ctaLabel}: ${input.ctaUrl}`] : []),
    ...(input.secondaryNotice ? ['', input.secondaryNotice] : []),
    '', `Website: ${BRAND_URL}`, `Support: ${SUPPORT_EMAIL}`,
  ].join('\n');
  return { html, text };
}
