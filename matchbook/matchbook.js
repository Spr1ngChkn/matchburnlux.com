/* matchbook.js: the browser half of Matchbook (owner, 2026-10-11), the
   self-eliminating private files. The tool that lights and burns matches is
   tools/matchbook/matchbook.js; the full notes live there.

   Two jobs:
   1. On a match page (it has .match-lock): read the burn time from
      <meta name="matchbook-burn">. Past it, the page shows the ash notice and
      never fetches the encrypted file. Before it, the passcode handed over by the
      door (sessionStorage, this tab only, read once) decrypts payload.json
      (PBKDF2-SHA-256 -> AES-GCM). A watch checks the clock every 15 seconds and
      wipes the open page the moment the burn time passes.
   2. At the MBL door: window.Matchbook.tryOpen(passcode) tries the passcode
      against every lit match in book.json and resolves to the match's folder,
      or null. A wrong passcode simply fails to decrypt: nothing to compare. */
(function () {
  "use strict";

  function b64(s) { return Uint8Array.from(atob(s), function (ch) { return ch.charCodeAt(0); }); }

  // Resolves to the decrypted text, or rejects if the passcode is wrong.
  function decrypt(payloadUrl, pass) {
    return fetch(payloadUrl, { cache: "no-store" }).then(function (r) {
      if (!r.ok) { throw new Error("gone"); }
      return r.json();
    }).then(function (p) {
      return crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]).then(function (base) {
        return crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(p.salt), iterations: p.iter, hash: "SHA-256" },
          base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      }).then(function (key) {
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(p.iv) }, key, b64(p.ct));
      });
    }).then(function (plain) { return new TextDecoder().decode(plain); });
  }

  // 2. The door's lookup. base = the path from the current page to the site root.
  function tryOpen(pass, base) {
    base = base || "";
    if (!window.crypto || !crypto.subtle) { return Promise.resolve(null); }
    return fetch(base + "matchbook/book.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (book) {
      var now = Date.now();
      var lit = book.matches.filter(function (m) { return m.status === "lit" && Date.parse(m.burn) > now; });
      // One at a time: each try is a slow key derivation, on purpose.
      return lit.reduce(function (found, m) {
        return found.then(function (hit) {
          if (hit) { return hit; }
          return decrypt(base + m.slug + "/payload.json", pass).then(function () { return m.slug + "/"; }, function () { return null; });
        });
      }, Promise.resolve(null));
    }).catch(function () { return null; });
  }
  window.Matchbook = { tryOpen: tryOpen };

  // 1. The match page.
  var lock = document.querySelector(".match-lock");
  if (!lock) { return; }
  var msg = lock.querySelector(".match-msg");
  var body = document.querySelector(".match-body");
  var deadline = document.querySelector(".match-deadline");
  var meta = document.querySelector('meta[name="matchbook-burn"]');
  var burnAt = meta ? Date.parse(meta.content) : NaN;

  // Tap or click a picture in the file to see it full screen (owner, 2026-11-29: "make the slides pop out when touched").
  // Tap the picture again for a closer look; tap outside it, or press Esc, to close. Pinch-zoom works too.
  function enableZoom(root) {
    var imgs = Array.prototype.filter.call(root.querySelectorAll("img"), function (im) { return !im.classList.contains("mb-thumb") && !im.closest(".mb-deck"); }); // preview cards link to their section instead (owner, 2026-12-10)
    if (!imgs.length) { return; }
    var ov = document.createElement("div");
    ov.className = "mb-zoom";
    ov.hidden = true;
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    var big = document.createElement("img");
    big.alt = "";
    ov.appendChild(big);
    var hint = document.createElement("p");
    hint.className = "mb-zoom-hint";
    hint.textContent = "Tap the slide to zoom · tap outside or press Esc to close";
    ov.appendChild(hint);
    document.body.appendChild(ov);
    var last = null;
    function close() {
      ov.hidden = true;
      big.classList.remove("mb-zoom-full");
      big.removeAttribute("src");
      document.documentElement.classList.remove("mb-zoom-open");
      if (last) { last.focus(); }
    }
    Array.prototype.forEach.call(imgs, function (im) {
      im.classList.add("mb-zoomable");
      im.setAttribute("tabindex", "0");
      im.setAttribute("role", "button");
      im.setAttribute("aria-label", (im.alt || "Slide") + ": open larger");
      function open() {
        last = im;
        big.src = im.src;
        big.alt = im.alt;
        ov.hidden = false;
        ov.scrollTop = 0;
        ov.scrollLeft = 0;
        document.documentElement.classList.add("mb-zoom-open");
        ov.focus();
      }
      im.setAttribute("draggable", "false");
      im.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      im.addEventListener("click", open);
      im.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      });
    });
    ov.tabIndex = -1;
    ov.addEventListener("click", function (e) { if (e.target === ov) { close(); } });
    big.setAttribute("draggable", "false");
    big.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    big.addEventListener("click", function () { big.classList.toggle("mb-zoom-full"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !ov.hidden) { close(); } });
  }
  // Preview cards open their file as a presentation window (owner, 2026-12-10: "touching them opens presentations windows").
  // One page at a time: arrows, swipe, or the buttons; Esc or the close button returns to the cards.
  function enableDecks(root) {
    var cards = root.querySelectorAll("a.mb-card[data-deck]");
    if (!cards.length) { return; }
    var ov = document.createElement("div");
    ov.className = "mb-zoom mb-show";
    ov.hidden = true;
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.tabIndex = -1;
    var big = document.createElement("img");
    big.alt = "";
    big.className = "mb-show-img";
    var prev = document.createElement("button"); prev.type = "button"; prev.className = "mb-show-btn mb-show-prev"; prev.textContent = "‹"; prev.setAttribute("aria-label", "Previous page");
    var next = document.createElement("button"); next.type = "button"; next.className = "mb-show-btn mb-show-next"; next.textContent = "›"; next.setAttribute("aria-label", "Next page");
    var shut = document.createElement("button"); shut.type = "button"; shut.className = "mb-show-btn mb-show-close"; shut.textContent = "×"; shut.setAttribute("aria-label", "Close");
    var count = document.createElement("p"); count.className = "mb-zoom-hint";
    var paper = document.createElement("div");
    paper.className = "mb-paper";
    paper.hidden = true;
    ov.appendChild(big); ov.appendChild(paper); ov.appendChild(prev); ov.appendChild(next); ov.appendChild(shut); ov.appendChild(count);
    document.body.appendChild(ov);
    var pages = [], at = 0, last = null, title = "";
    // Pages are pictures (a deck), or typed articles (a journal in The Files' style, 2026-12-10).
    function show() {
      var pg = pages[at];
      if (pg.tagName === "IMG") {
        paper.hidden = true; paper.innerHTML = "";
        big.hidden = false; big.src = pg.src; big.alt = pg.alt;
      } else {
        big.hidden = true; big.removeAttribute("src");
        paper.innerHTML = ""; paper.appendChild(pg.cloneNode(true)); paper.hidden = false;
        ov.scrollTop = 0;
      }
      count.textContent = title + " · " + (at + 1) + " / " + pages.length;
      prev.disabled = at === 0;
      next.disabled = at === pages.length - 1;
    }
    function go(d) { var n = at + d; if (n >= 0 && n < pages.length) { at = n; show(); } }
    function close() {
      ov.hidden = true;
      big.removeAttribute("src");
      paper.innerHTML = "";
      document.documentElement.classList.remove("mb-zoom-open");
      if (last) { last.focus(); }
    }
    Array.prototype.forEach.call(cards, function (card) {
      card.addEventListener("click", function (e) {
        var sec = document.getElementById(card.getAttribute("data-deck"));
        if (!sec) { return; }
        e.preventDefault();
        pages = sec.querySelectorAll("img");
        if (!pages.length) { pages = sec.querySelectorAll("article"); }
        if (!pages.length) { return; }
        var h = sec.querySelector("h2"); title = h ? h.textContent : "";
        at = 0; last = card; show();
        ov.hidden = false;
        document.documentElement.classList.add("mb-zoom-open");
        ov.focus();
      });
    });
    prev.addEventListener("click", function () { go(-1); });
    next.addEventListener("click", function () { go(1); });
    shut.addEventListener("click", close);
    big.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    ov.addEventListener("click", function (e) { if (e.target === ov) { close(); } });
    document.addEventListener("keydown", function (e) {
      if (ov.hidden) { return; }
      if (e.key === "Escape") { close(); }
      else if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    });
    var x0 = null;
    ov.addEventListener("touchstart", function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    ov.addEventListener("touchend", function (e) {
      if (x0 === null) { return; }
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) { go(dx < 0 ? 1 : -1); }
    });
  }
  function toAsh() {
    Array.prototype.forEach.call(document.querySelectorAll(".mb-zoom"), function (z) { z.remove(); });
    document.documentElement.classList.remove("mb-zoom-open");
    body.innerHTML = "";
    body.hidden = true;
    lock.hidden = false;
    lock.querySelector("h1").textContent = "Transmission ended";
    msg.textContent = "This transmission self-eliminated. The offer and its terms went with it. To revisit it, ask for a new file.";
    if (deadline) { deadline.hidden = true; }
  }

  // No burn time is treated as burned: a match never stays open by accident.
  if (isNaN(burnAt) || Date.now() >= burnAt) { toAsh(); return; }

  var watch = window.setInterval(function () {
    if (Date.now() >= burnAt) { window.clearInterval(watch); toAsh(); }
  }, 15000);

  // A file that opens on its own page (owner, 2026-12-10: the Matchbook Archive in The Files, "Passcode required").
  var unlock = lock.querySelector("form.match-unlock");
  if (unlock) {
    unlock.addEventListener("submit", function (e) {
      e.preventDefault();
      var field = unlock.querySelector("input");
      var typed = field ? field.value.trim().toLowerCase() : "";
      if (!typed || !window.crypto || !crypto.subtle) { return; }
      msg.textContent = "Opening the file...";
      decrypt("payload.json", typed).then(function (html) {
        if (Date.now() >= burnAt) { toAsh(); return; }
        body.innerHTML = html;
        enableZoom(body);
        enableDecks(body);
        body.hidden = false;
        lock.hidden = true;
      }).catch(function () {
        msg.textContent = "Passcode required.";
        if (field) { field.value = ""; field.focus(); }
      });
    });
  }

  var pass = null;
  try {
    pass = sessionStorage.getItem("file-pass");
    sessionStorage.removeItem("file-pass");
  } catch (e) { /* no storage: the page points to the door */ }
  if (!pass || !window.crypto || !crypto.subtle) { return; }

  msg.textContent = "Opening the file...";
  decrypt("payload.json", pass).then(function (html) {
    if (Date.now() >= burnAt) { toAsh(); return; }
    body.innerHTML = html;
    enableZoom(body);
    enableDecks(body);
    body.hidden = false;
    lock.hidden = true;
  }).catch(function () {
    msg.textContent = "This file opens at the door.";
  });
})();
