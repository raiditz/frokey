/* Frokey: no copying from or pasting into typing texts.
   Covers the Practice text, the Typing test text and the Multiplayer race text, plus the boxes that capture your typing.
   The text cannot be selected, copied, cut, dragged or opened with the right-click menu, and nothing can be pasted or dropped
   into the typing boxes (keyboard shortcuts, the context menu, drag and drop, and the browser's "beforeinput" paste routes). */
(function () {
  "use strict";
  const TEXT = ".tt-view, .typing-text, .practice-text, .mp-view, .mp-text, .replay-text";
  const BOX = "#typingCapture, #testInput, #raceInput, .sr-capture, .tt-input-hidden";
  const block = (e) => { e.preventDefault(); e.stopPropagation(); };
  const inGuarded = (t) => !!(t && t.closest && t.closest(TEXT + ", " + BOX));
  ["copy", "cut", "paste", "drop", "dragstart", "contextmenu", "selectstart"].forEach((ev) =>
    document.addEventListener(ev, (e) => { if (inGuarded(e.target)) block(e); }, true),
  );
  document.addEventListener("beforeinput", (e) => {
    if (!e.target || !e.target.matches || !e.target.matches(BOX)) return;
    if (/^insertFrom(Paste|Drop|Yank)$|^deleteBy(Cut|Drag)$/.test(e.inputType || "")) block(e);
  }, true);
  document.addEventListener("keydown", (e) => {
    if (!inGuarded(e.target)) return;
    const k = (e.key || "").toLowerCase();
    if ((e.ctrlKey || e.metaKey) && ["c", "v", "x", "a", "insert"].includes(k)) block(e);
    if (e.shiftKey && (k === "insert" || k === "delete")) block(e); // Shift+Insert paste, Shift+Delete cut
  }, true);
  const css = document.createElement("style");
  css.textContent = TEXT + "{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}";
  document.head.appendChild(css);
})();
