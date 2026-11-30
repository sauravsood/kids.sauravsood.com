// Calm-by-design rule: links that leave kids.sauravsood.com need a grown-up.
// Any tap on a link to another site opens a small check with a sum that a
// young child can't easily answer. Add to a page with:
//   <script src="/shared/grownup.js" defer></script>
(function () {
  "use strict";

  function css() {
    const s = document.createElement("style");
    s.textContent = `
      .gu { border: 0; border-radius: 28px; padding: 28px; max-width: min(420px, calc(100vw - 32px));
            background: #fff; color: #3a3f4b; box-shadow: 0 10px 40px rgba(58,63,75,.25);
            font-family: ui-rounded, "SF Pro Rounded", "Nunito", system-ui, -apple-system, sans-serif; }
      .gu::backdrop { background: rgba(58,63,75,.45); }
      .gu h2 { margin: 0 0 6px; font-size: 24px; }
      .gu p { margin: 0 0 16px; color: #7b8291; font-size: 16px; line-height: 1.4; word-break: break-word; }
      .gu label { display: block; font-size: 20px; font-weight: 800; margin-bottom: 10px; }
      .gu input { width: 100%; font: inherit; font-size: 24px; padding: 12px 16px; border-radius: 16px;
                  border: 2px solid #f1e6d6; box-sizing: border-box; -webkit-user-select: text; user-select: text; }
      .gu .row { display: flex; gap: 12px; justify-content: flex-end; margin-top: 18px; }
      .gu button { font: inherit; font-size: 18px; font-weight: 800; border: 0; border-radius: 999px;
                   padding: 14px 24px; min-height: 56px; cursor: pointer; }
      .gu .stay { background: #f1e6d6; color: #3a3f4b; }
      .gu .go2 { background: #3a3f4b; color: #fff; }
      .gu .bad { color: #d6455d; font-size: 15px; min-height: 20px; margin: 8px 0 0; }`;
    document.head.appendChild(s);
  }

  let dialog = null;
  // ask({ text, go, done }): text is the line under the title, go and stay
  // are the button labels, done runs after a right answer.
  function ask(opts) {
    if (!dialog) {
      css();
      dialog = document.createElement("dialog");
      dialog.className = "gu";
      dialog.innerHTML = `
        <form method="dialog">
          <h2>Ask a grown-up</h2>
          <p class="why"></p>
          <label><span class="q"></span> = ?</label>
          <input class="a" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="Answer">
          <p class="bad" aria-live="polite"></p>
          <div class="row">
            <button class="stay" value="stay" type="submit">Stay here</button>
            <button class="go2" value="go" type="submit">Go</button>
          </div>
        </form>`;
      document.body.appendChild(dialog);
    }
    const a = 12 + Math.floor(Math.random() * 30);
    const b = 11 + Math.floor(Math.random() * 30);
    dialog.querySelector(".why").textContent = opts.text;
    dialog.querySelector(".go2").textContent = opts.go || "Go";
    dialog.querySelector(".stay").textContent = opts.stay || "Stay here";
    dialog.querySelector(".q").textContent = `${a} + ${b}`;
    const input = dialog.querySelector(".a");
    const bad = dialog.querySelector(".bad");
    input.value = "";
    bad.textContent = "";
    const form = dialog.querySelector("form");
    form.onsubmit = (e) => {
      if (e.submitter && e.submitter.value === "go") {
        if (Number(input.value) === a + b) {
          dialog.close();
          opts.done();
        } else {
          e.preventDefault();
          bad.textContent = "Not quite. Ask a grown-up to help.";
        }
      }
    };
    dialog.showModal();
  }

  document.addEventListener("click", (e) => {
    const link = e.target.closest && e.target.closest("a[href]");
    if (!link) return;
    let url;
    try { url = new URL(link.href, location.href); } catch { return; }
    if (!/^https?:$/.test(url.protocol) || url.origin === location.origin) return;
    // Trace's own site and the kids hub are one place for a child.
    if (/^(kids|trace)\.sauravsood\.com$/.test(url.hostname) && /^(kids|trace)\.sauravsood\.com$/.test(location.hostname)) return;
    e.preventDefault();
    ask({ text: "This goes to another website: " + url.hostname, done: () => { location.href = url.href; } });
  });

  // For grown-up-only parts of an app (adding pocket money, choosing routines):
  //   window.askGrownUp("Adding pocket money is for grown-ups.").then(() => …)
  // The promise only settles when the sum is answered correctly.
  window.askGrownUp = (text, go) => new Promise((resolve) => ask({ text, go: go || "OK", stay: "Cancel", done: resolve }));

  // Feedback bubble (public/feedback/bubble.js): small and quiet here, it
  // asks the grown-up sum before the form opens, and it stays off the
  // full-screen apps themselves (only the hub and each app's front page;
  // Trace is a full-screen app at /trace/ itself).
  const inApp = /\/app\/|^\/sky\/view\/|^\/dino\/museum\/|^\/trace\//.test(location.pathname);
  if (!inApp && window.top === window && !document.querySelector('script[src*="/feedback/bubble.js"]')) {
    const fb = document.createElement("script");
    fb.src = "/feedback/bubble.js";
    Object.assign(fb.dataset, { grownup: "", size: "44px", color: "#ffffff", ink: "#3a3f4b", accent: "#3a3f4b", opacity: "0.8" });
    document.head.appendChild(fb);
  }
})();
