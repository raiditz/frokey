/* Frokey confirmation dialog: one accessible modal used for every destructive or account action
   (erase progress, sign out, delete account). TNDialog.confirm({...}) resolves true or false. */
(function () {
  "use strict";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function confirm(o) {
    o = o || {};
    return new Promise((resolve) => {
      const prev = document.activeElement;
      const wrap = document.createElement("div");
      wrap.className = "tnd-back";
      const items = (o.points || []).map((p) => "<li>" + esc(p) + "</li>").join("");
      const needText = o.typeToConfirm ? String(o.typeToConfirm) : "";
      wrap.innerHTML =
        '<div class="tnd-box' + (o.danger ? " danger" : "") + '" role="alertdialog" aria-modal="true" aria-labelledby="tndT" aria-describedby="tndB">' +
        '<h2 id="tndT">' + esc(o.title || "Are you sure?") + "</h2>" +
        '<div id="tndB">' + (o.message ? "<p>" + esc(o.message) + "</p>" : "") + (items ? "<ul>" + items + "</ul>" : "") + "</div>" +
        (needText ? '<label class="tnd-type">Type <b>' + esc(needText) + '</b> to continue<input type="text" autocomplete="off" autocapitalize="off" spellcheck="false"></label>' : "") +
        '<div class="tnd-actions"><button type="button" class="btn btn-secondary" data-no>' + esc(o.cancelLabel || "Cancel") + '</button>' +
        '<button type="button" class="btn ' + (o.danger ? "danger-btn" : "btn-primary") + '" data-yes' + (needText ? " disabled" : "") + ">" + esc(o.confirmLabel || "Continue") + "</button></div></div>";
      document.body.appendChild(wrap);
      const yes = wrap.querySelector("[data-yes]"), no = wrap.querySelector("[data-no]"), inp = wrap.querySelector("input");
      const close = (v) => { document.removeEventListener("keydown", key, true); wrap.remove(); try { prev && prev.focus && prev.focus(); } catch (_) {} resolve(v); };
      const key = (e) => {
        if (e.key === "Escape") { e.preventDefault(); close(false); }
        if (e.key === "Tab") { const f = [no, ...(inp ? [inp] : []), yes].filter((x) => !x.disabled); const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
      };
      document.addEventListener("keydown", key, true);
      yes.addEventListener("click", () => close(true));
      no.addEventListener("click", () => close(false));
      wrap.addEventListener("mousedown", (e) => { if (e.target === wrap) close(false); });
      if (inp) inp.addEventListener("input", () => { yes.disabled = inp.value.trim().toLowerCase() !== needText.toLowerCase(); });
      (inp || no).focus();
    });
  }
  window.TNDialog = { confirm };
})();
