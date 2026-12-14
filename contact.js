/* Contact page: copy the support address (for people without an email app). */
(() => {
  const btn = document.getElementById("copyEmail"), out = document.getElementById("copyStatus");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const done = (msg) => (out.textContent = msg);
    if (!navigator.clipboard) return done("Select the address to copy it.");
    navigator.clipboard.writeText("frokey.support@gmail.com").then(() => done("Copied"), () => done("Select the address to copy it."));
  });
})();
