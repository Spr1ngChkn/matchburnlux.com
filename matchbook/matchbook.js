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
    var imgs = root.querySelectorAll("img");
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
    body.hidden = false;
    lock.hidden = true;
  }).catch(function () {
    msg.textContent = "This file opens at the door.";
  });
})();
