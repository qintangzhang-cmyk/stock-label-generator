// Shared by index.html and sg/index.html.
//
// Two in-page replacements for browser features that fail silently:
//  - ask():  instead of window.confirm(). Browsers stop showing confirm() after
//            a few in a row, and many in-app browsers never show it; it then
//            just returns false, so "Download" looked dead on mornings when the
//            prices were late (the only time it asked).
//  - save(): computers: starts the download. iPads/phones: shows a "save to
//            Photos" button, because the stores' iPads could not download.
//            Both also show the picture, so it can always be saved by
//            long-press / right-click.
window.StickerSave = (() => {
  const el = (tag, css, text) => {
    const n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  };
  const BTN = 'display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:12px;border:0;border-radius:8px;' +
              'font-size:15px;font-weight:700;text-align:center;text-decoration:none;cursor:pointer;';
  const PRIMARY = BTN + 'background:#008C91;color:#fff;';
  const PLAIN = BTN + 'background:#e5e7eb;color:#111827;';

  let closeCurrent = null;

  function open(onDismiss) {
    if (closeCurrent) closeCurrent();
    const back = el('div', 'position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px;');
    const box = el('div', 'background:#fff;color:#111827;border-radius:12px;padding:18px;width:100%;max-width:420px;max-height:92vh;overflow:auto;box-sizing:border-box;');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    back.appendChild(box);
    const onKey = e => { if (e.key === 'Escape') dismiss(); };
    const close = () => {
      document.removeEventListener('keydown', onKey);
      back.remove();
      if (closeCurrent === dismiss) closeCurrent = null;
    };
    function dismiss() { close(); if (onDismiss) onDismiss(); }
    back.addEventListener('click', e => { if (e.target === back) dismiss(); });
    document.addEventListener('keydown', onKey);
    closeCurrent = dismiss;
    document.body.appendChild(back);
    return { box, close, dismiss };
  }

  // Resolves true / false.
  function ask(message, okText, cancelText) {
    return new Promise(resolve => {
      const d = open(() => resolve(false));
      d.box.appendChild(el('div', 'white-space:pre-line;font-size:15px;line-height:1.6;margin-bottom:8px;', message));
      const ok = el('button', PRIMARY, okText);
      ok.type = 'button';
      ok.addEventListener('click', () => { d.close(); resolve(true); });
      const no = el('button', PLAIN, cancelText);
      no.type = 'button';
      no.addEventListener('click', d.dismiss);
      d.box.append(ok, no);
      ok.focus();
    });
  }

  function toBlob(dataUrl) {
    const [head, body] = dataUrl.split(',');
    const bin = atob(body);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: head.slice(5, head.indexOf(';')) });
  }

  // iPadOS Safari calls itself a Mac, so check for touch as well.
  const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
                 (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  // text: { title, hint, hintTouch, hintHold, again, file, share, close }
  function save(dataUrl, filename, text) {
    const blob = toBlob(dataUrl);
    const url = URL.createObjectURL(blob);
    const d = open(() => setTimeout(() => URL.revokeObjectURL(url), 60000));

    // Phones and tablets: the system share sheet has "Save Image" (to Photos).
    let file = null;
    try { file = new File([blob], filename, { type: blob.type }); } catch (_) { /* old browser */ }
    const canShare = !!(file && navigator.maxTouchPoints > 0 && navigator.canShare && navigator.canShare({ files: [file] }));
    const touchFirst = IS_IOS || canShare;

    d.box.appendChild(el('div', 'font-size:16px;font-weight:700;', text.title));
    d.box.appendChild(el('div', 'font-size:14px;line-height:1.6;color:#4b5563;margin:4px 0 10px;',
      !touchFirst ? text.hint : canShare ? text.hintTouch : text.hintHold));
    const img = el('img', 'display:block;width:100%;border:1px solid #d1d5db;border-radius:6px;-webkit-touch-callout:default;');
    img.src = dataUrl;  // not the blob URL: in-app browsers can only long-press-save this one
    img.alt = filename;
    d.box.appendChild(img);

    if (canShare) {
      const share = el('button', PRIMARY, text.share);
      share.type = 'button';
      share.addEventListener('click', () => navigator.share({ files: [file] }).catch(() => {}));
      d.box.appendChild(share);
    }

    // A page opened from the iPad home screen has no download manager: the link
    // would replace the page with the bare picture and no way back.
    let link = null;
    if (!navigator.standalone) {
      link = el('a', touchFirst ? PLAIN : PRIMARY, touchFirst ? text.file : text.again);
      link.href = url;
      link.download = filename;
      d.box.appendChild(link);
    }
    const close = el('button', PLAIN, text.close);
    close.type = 'button';
    close.addEventListener('click', d.dismiss);
    d.box.appendChild(close);

    // On iPad/iPhone the share button is the reliable way, so do not also pop up
    // Safari's own download prompt on top of it.
    if (link && !touchFirst) link.click();
  }

  return { ask, save };
})();
