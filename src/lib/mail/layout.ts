export const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

export function emailButton(label:string,url:string) {
 return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 28px"><tr><td bgcolor="#4A533C" style="border-radius:7px"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 20px;color:#FFFFFF;font-size:15px;font-weight:bold;text-decoration:none;border:1px solid #4A533C;border-radius:7px">${escapeHtml(label)}</a></td></tr></table>`;
}

// contentHtml and heroHtml are assembled by the templates from escaped values.
export function emailFrame(title:string,preview:string,contentHtml:string,heroHtml='') {
 return `<div style="margin:0;padding:0;background:#FAF8F5;color:#2E3326;font-family:Arial,Helvetica,sans-serif;color-scheme:light"><div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapeHtml(preview)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FAF8F5"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="width:100%;max-width:600px;border:1px solid #E2DCD0;border-radius:12px"><tr><td style="padding:26px 28px 22px"><p style="margin:0;font-size:27px;letter-spacing:-1px;font-weight:bold;color:#4A533C">SamaSama</p><p style="margin:5px 0 0;font-size:11px;letter-spacing:1.6px;color:#616954;text-transform:uppercase">Tested first. Bought together.</p></td></tr>${heroHtml}<tr><td style="padding:28px"><h1 style="margin:0 0 24px;font-size:32px;line-height:1.2;letter-spacing:-.7px;color:#2E3326">${escapeHtml(title)}</h1>${contentHtml}</td></tr></table><p style="margin:18px 0 0;font-size:12px;color:#616954;line-height:1.6">SamaSama · <a href="mailto:hello@samasama.sg" style="color:#4A533C">hello@samasama.sg</a></p></td></tr></table></div>`;
}
