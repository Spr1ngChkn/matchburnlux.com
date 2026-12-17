/* Memberships: pick a level, leave one email. Goes on the Spr1ngChkn list on the Bench. No payment here (owner, 2026-12-17). */
(function () {
  "use strict";
  var f = document.getElementById("join-form");
  if (!f) { return; }
  var say = f.querySelector(".join-say"), go = f.querySelector("button"), pick = f.level;
  var NAMES = { recon: "Recon", operator: "Operator", squad: "Squad Lead", raid: "Raid Day" };
  f.hidden = false;
  Array.prototype.forEach.call(document.querySelectorAll("[data-join]"), function (b) {
    b.hidden = false;
    b.addEventListener("click", function () {
      pick.value = b.getAttribute("data-join");
      f.classList.remove("is-done");
      say.textContent = "";
      f.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      f.email.focus({ preventScroll: true });
    });
  });
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = f.email.value.trim(), level = pick.value;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { say.textContent = "Check your email address."; f.email.focus(); return; }
    if (!f.consent.checked) { say.textContent = "Tick the box so we know it's a yes."; f.consent.focus(); return; }
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 9000);
    go.disabled = true;
    say.textContent = "One moment...";
    fetch("https://se-door.taila0c073.ts.net/list", { method: "POST", signal: stop.signal, credentials: "omit",
      body: new URLSearchParams({ email: email, consent: "yes", brand: "se", website: f.website.value, from: "member-" + level }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.say === "sent") {
          f.classList.add("is-done");
          say.textContent = "You're in line for " + NAMES[level] + ". We'll email you when it opens.";
          try { localStorage.setItem("list-rest-se", String(Date.now() + 365 * 86400000)); } catch (x) {  }
        }
        else if (j.say === "email") { say.textContent = "Check your email address."; }
        else if (j.say === "busy") { say.textContent = "That's a lot of sign-ups. Try again in an hour."; }
        else { throw new Error("unexpected"); }
      })
      .catch(function () { say.textContent = "We can't save it right now. Try later, or write to spr1ngchkn@matchburnlux.com."; })
      .then(function () { clearTimeout(timer); go.disabled = false; });
  });
})();
