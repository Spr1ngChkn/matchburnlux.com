

if (window.location.protocol === "http:" && !/^(127\.0\.0\.1|localhost)$/.test(window.location.hostname)) {
  window.location.replace("https://" + window.location.host + window.location.pathname + window.location.search + window.location.hash);
}

var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

var SE_DOOR = document.body && document.body.getAttribute("data-door") === "se";
var SM_DOOR = document.body && document.body.getAttribute("data-door") === "sm";
var SIDE_DOOR = SE_DOOR || SM_DOOR;

/* The lists: one per brand, all kept on the Bench. Nothing is sent from here; we only collect (owner, 2026-12-17). */
var BENCH = "https://se-door.taila0c073.ts.net";
var DoorList = (function () {
  "use strict";
  var key = SE_DOOR ? "se" : SM_DOOR ? "sm" : "mbl";
  var root = SIDE_DOOR || /\/contact\//.test(window.location.pathname) ? "../" : "";
  var B = {
    mbl: { name: "Matchburn LUX", img: "img/match.png", w: 115, h: 92, title: "Get the first knock", line: "Hear first about new work, events and openings at the office.", go: "Put me on the list", done: "You're on the list. We'll knock when there's news.", mail: "ignite@matchburnlux.com" },
    se: { name: "Spr1ngChkn", img: "img/se-chick.png", w: 160, h: 114, title: "Wake up with the crow", line: "First call when memberships open, plus streams and new builds.", go: "Count me in", done: "You're in. The rooster has your number.", mail: "spr1ngchkn@matchburnlux.com" },
    sm: { name: "Silver Monkey", img: "img/sm-monkey-silver.png?v=2", w: 287, h: 320, title: "Walk with us", line: "Class times, and word when the soaps and salves are ready.", go: "Keep me posted", done: "Thank you. We'll be in touch, quietly.", mail: "ignite@matchburnlux.com" }
  }[key];
  var DAY = 86400000;

  function get(store, k) { try { return store.getItem(k); } catch (e) { return null; } }
  function set(store, k, v) { try { store.setItem(k, v); } catch (e) {  } }
  function seen(days) {
    set(window.localStorage, "list-rest-" + key, String(Date.now() + (days || 30) * DAY));
    set(window.sessionStorage, "list-shown", "1");
  }

  function send(email, from, website) {
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 9000);
    return fetch(BENCH + "/list", { method: "POST", signal: stop.signal, credentials: "omit",
      body: new URLSearchParams({ email: email, consent: "yes", brand: key, website: website, from: from }) })
      .then(function (r) { clearTimeout(timer); return r.json(); })
      .then(function (j) { if (j.say === "sent") { seen(365); } return j.say; });
  }

  function form(from) {
    var f = document.createElement("form"), id = "dl-" + from;
    f.className = "list-form";
    f.noValidate = true;
    f.innerHTML = '<label for="' + id + '">Your email</label>' +
      '<input id="' + id + '" name="email" type="email" maxlength="254" autocomplete="email" inputmode="email" spellcheck="false" required>' +
      '<label class="list-yes"><input type="checkbox" name="consent" value="yes"><span>Yes, email me ' + B.name + ' news. I can leave any time.</span></label>' +
      '<div class="hp" aria-hidden="true"><label for="' + id + '-w">Leave this empty</label><input id="' + id + '-w" name="website" type="text" tabindex="-1" autocomplete="off"></div>' +
      '<button type="submit">' + B.go + '</button><p class="list-say" role="status" aria-live="polite"></p>' +
      '<p class="list-fine">No spam, never sold. <a href="' + root + 'privacy/#list">Privacy</a></p>';
    var say = f.querySelector(".list-say"), go = f.querySelector("button");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value.trim())) { say.textContent = "Check your email address."; f.email.focus(); return; }
      if (!f.consent.checked) { say.textContent = "Tick the box so we know it's a yes."; f.consent.focus(); return; }
      go.disabled = true;
      say.textContent = "One moment...";
      send(f.email.value.trim(), from, f.website.value)
        .then(function (got) {
          if (got === "sent") { f.classList.add("is-done"); say.textContent = B.done; }
          else if (got === "email") { say.textContent = "Check your email address."; }
          else if (got === "busy") { say.textContent = "That's a lot of sign-ups. Try again in an hour."; }
          else { throw new Error("unexpected"); }
        })
        .catch(function () { say.textContent = "We can't save it right now. Try later, or write to " + B.mail + "."; })
        .then(function () { go.disabled = false; });
    });
    return f;
  }

  return {
    key: key,
    seen: seen,
    name: B.name,
    send: send,
    panel: function () {
      var s = document.createElement("section");
      s.id = "list";
      s.className = "note-card door-panel list-card";
      s.setAttribute("aria-labelledby", "list-name");
      s.innerHTML = '<button type="button" class="panel-close">Close</button>' +
        '<img class="list-logo" src="' + root + B.img + '" alt="" width="' + B.w + '" height="' + B.h + '">' +
        '<h2 id="list-name" class="note-title" tabindex="-1">' + B.title + '</h2><p class="info-line">' + B.line + '</p>';
      s.appendChild(form(key + "-door"));
      (document.querySelector("main") || document.body).appendChild(s);
      return s;
    },
    /* Once per visit, then it rests 30 days. It waits for the visitor to get past the entry words. */
    whenReady: function (show) {
      if (get(window.sessionStorage, "list-shown") || Number(get(window.localStorage, "list-rest-" + key)) > Date.now() || window.location.hash) { return; }
      var calmFor = 0, last = Date.now();
      ["pointerdown", "keydown"].forEach(function (n) { document.addEventListener(n, function () { last = Date.now(); }, true); });
      var t = window.setInterval(function () {
        var gate = document.getElementById("entry-gate");
        if ((gate && !gate.hidden) || document.hidden) { return; }
        calmFor += 1;
        if (get(window.sessionStorage, "list-shown")) { window.clearInterval(t); return; }
        if (calmFor >= 20 && Date.now() - last > 4000 && show()) { window.clearInterval(t); seen(); }
      }, 1000);
    }
  };
})();
var DOOR_BASE = (document.currentScript && document.currentScript.src.replace(/door\.js(\?.*)?$/, "")) || "";

var walkCues = [];

function showWalkCue(onWalk, side, label, again) {
  var left = side === "left";
  if (!again) {
    walkCues.push([onWalk, side, label]);
  }
  var hallway = document.querySelector(".hallway");
  if (!hallway || hallway.querySelector(left ? ".walk-cue--left" : ".walk-cue:not(.walk-cue--left)")) {
    return;
  }
  var cue = document.createElement("button");
  cue.type = "button";
  cue.className = left ? "walk-cue walk-cue--left" : "walk-cue";
  cue.setAttribute("aria-label", label || (left ? "Walk back up the hall" : "Walk on down the hall"));
  var icon = document.createElement("img");
  icon.className = "walk-cue-icon";
  icon.src = DOOR_BASE + (left ? "img/walk-left.svg" : "img/walk.svg");
  icon.alt = "";
  cue.appendChild(icon);
  hallway.appendChild(cue);
  var gone = false;
  function go(e) {
    if (gone) {
      return;
    }
    gone = true;
    if (e && e.pointerType === "touch") {
      var img = document.createElement("img");
      img.src = DOOR_BASE + (left ? "img/walk-left.svg" : "img/walk.svg");
      img.alt = "";
      img.className = "touch-icon touch-walk";
      img.style.left = e.clientX + "px";
      img.style.top = e.clientY + "px";
      document.body.appendChild(img);
      window.setTimeout(function () { img.remove(); }, 900);
    }
    cue.classList.add("is-gone");
    window.setTimeout(function () { cue.remove(); }, 600);
    onWalk();
  }
  cue.addEventListener("pointerup", go);
  cue.addEventListener("click", function () { go(null); });
  window.setTimeout(function () { cue.classList.add("is-shown"); }, 50);
  // Both cues fade to a faint figure and come up on hover (owner, 2026-10-18).
  {
    var idleTimer = window.setTimeout(function () { cue.classList.add("is-idle"); }, 3000);
    cue.addEventListener("pointerenter", function () {
      window.clearTimeout(idleTimer);
      cue.classList.remove("is-idle");
    });
    cue.addEventListener("pointerleave", function () {
      idleTimer = window.setTimeout(function () { cue.classList.add("is-idle"); }, 900);
    });
    cue.addEventListener("focus", function () { cue.classList.remove("is-idle"); });
  }
}

// Back/forward can restore a page from the browser's cache mid-walk, ghost
// door and all. Put the hallway back the way it was and re-hang the cues.
window.addEventListener("pageshow", function (e) {
  if (!e.persisted) {
    return;
  }
  var hallway = document.querySelector(".hallway");
  if (!hallway) {
    return;
  }
  hallway.classList.remove("is-leaving", "is-walking-back");
  hallway.querySelectorAll(".door-ghost, .bamboo-ghost, .walk-cue").forEach(function (el) { el.remove(); });
  walkCues.forEach(function (c) { showWalkCue(c[0], c[1], c[2], true); });
});

function walkAcross(o) {
  var walk = Hallway.footsteps(5200) || 5200;
  Hallway.player.stop();
  document.dispatchEvent(new CustomEvent("hall-walk"));
  try { sessionStorage.setItem(o.flag, "1"); } catch (err) {  }
  var hallway = document.querySelector(".hallway");
  if (hallway) {
    hallway.style.setProperty("--walk-ms", walk + "ms");
    hallway.style.setProperty("--step-ms", "860ms");
    hallway.style.setProperty("--steps", String(Math.round(walk / 860)));
    hallway.classList.remove("is-arriving");
    var realDoor = hallway.querySelector(".door:not(.door-ghost)");
    if (realDoor && !reduceMotion.matches) {
      var ghost = realDoor.cloneNode(true);
      ghost.classList.remove("is-open");
      ghost.classList.add("door-ghost");
      if (o.dir === "left") {
        ghost.classList.add("door-ghost--from-left");
      }
      ghost.setAttribute("aria-hidden", "true");
      ghost.removeAttribute("aria-label");
      ghost.querySelectorAll("[id]").forEach(function (el) { el.removeAttribute("id"); });
      ghost.querySelectorAll("button, .glass-silhouette, .sm-yinyang, .under-door-floor, .tv-light, .tv-glow, .slab-edge").forEach(function (el) { el.remove(); });
      var glass = ghost.querySelector(".glass");
      var lettering = ghost.querySelector(".glass-lettering");
      if (lettering) {
        lettering.innerHTML = o.lettering;
      }
      if (o.glow && glass && !glass.querySelector(".tv-glow")) {
        var glow = document.createElement("div");
        glow.className = "tv-glow";
        glow.innerHTML = "<span></span><span></span><span></span><span></span>";
        glass.insertBefore(glow, glass.querySelector(".glass-frost"));
      }
      if (o.silhouette && glass) {
        var sil = document.createElement("div");
        sil.className = "glass-silhouette";
        glass.insertBefore(sil, glass.firstChild);
      }
      ghost.classList.add(o.lettering === SE_GLASS ? "ghost-se" : o.lettering === SM_GLASS ? "ghost-sm" : "ghost-mbl");
      ghost.style.left = realDoor.offsetLeft + "px";
      ghost.style.top = realDoor.offsetTop + "px";
      ghost.style.width = realDoor.offsetWidth + "px";
      hallway.appendChild(ghost);
      if (o.bamboo) {
        var bamboo = document.createElement("div");
        bamboo.className = "sm-bamboo bamboo-ghost";
        bamboo.setAttribute("aria-hidden", "true");
        bamboo.innerHTML = "<span></span><span></span><span></span><i></i>";
        hallway.appendChild(bamboo);
      }
    }
    hallway.classList.add(o.dir === "left" ? "is-walking-back" : "is-leaving");
  }
  window.setTimeout(function () {
    window.location.href = o.dest;
  }, walk + 150);
}

var SE_GLASS = '<div class="glass-top"><img class="se-glass-logo" src="' + DOOR_BASE + 'img/se-chick.png" alt="">' +
  '<h1 class="wordmark"><span class="gold-leaf ghost-name">Spr1ngChkn</span>' +
  '<span class="gold-leaf ghost-ent">Enterprises</span></h1></div><hr class="glass-line ghost-line">' +
  '<div class="glass-bottom"><p class="gold-leaf glass-below ghost-tag">Game. Tech. Code.</p></div>';
var MBL_GLASS = '<div class="glass-top"><img class="glass-match" src="' + DOOR_BASE + 'img/match-circle.png" alt="" width="480" height="480"><h1 class="wordmark"><span class="wordmark-line gold-leaf">Matchburn</span>' +
  '<span class="wordmark-line wordmark-line--lux gold-leaf">LUX</span></h1>' +
  '<p class="gold-leaf glass-above">Creative Consultant</p></div><hr class="glass-line">' +
  '<div class="glass-bottom"><p class="gold-leaf glass-below">Technical Services</p></div>';
var SM_GLASS = '<div class="glass-top"><img class="sm-glass-logo" src="' + DOOR_BASE + 'img/sm-seal-silver.png" alt=""></div>';

var Hallway = (function () {
  "use strict";

  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  var ctx = null;
  var master = null;
  var muted = false;
  var phono = null;

  function unlock() {
    if (ctx) {
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      return true;
    }
    if (!AudioCtx) {
      return false;
    }
    ctx = new AudioCtx();
    ctx.resume();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;

    var compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 24;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.25;
    var warmth = ctx.createBiquadFilter();
    warmth.type = "lowpass";
    warmth.frequency.value = 6000;
    warmth.Q.value = 0.4;

    master.connect(compressor);
    compressor.connect(warmth);
    warmth.connect(ctx.destination);
    return true;
  }

  function ready() {
    return !!ctx && !muted;
  }

  function toggleMuted() {
    if (!ctx) {
      unlock();
      muted = false;
      play();
      return muted;
    }
    muted = !muted;
    var now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(muted ? 0 : 1, now + 0.5);
    return muted;
  }

  function noiseBuffer(seconds) {
    var buf = ctx.createBuffer(1, Math.max(1, Math.round(ctx.sampleRate * seconds)), ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  var roomConvolver = null;
  function room() {
    if (roomConvolver) {
      return roomConvolver;
    }
    var len = Math.round(ctx.sampleRate * 2.6);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.6 * Math.pow(1 - i / len, 3.2);
    }
    [0.011, 0.019, 0.031, 0.043, 0.058, 0.077].forEach(function (sec, k) {
      data[Math.round(sec * ctx.sampleRate)] += (k % 2 ? -1 : 1) * (0.9 - k * 0.12);
    });
    roomConvolver = ctx.createConvolver();
    roomConvolver.buffer = buf;
    var wet = ctx.createGain();
    wet.gain.value = 0.42;
    roomConvolver.connect(wet);
    wet.connect(master);
    return roomConvolver;
  }

  function burst(opts) {
    if (!ready()) {
      return;
    }
    var dur = opts.duration || 0.05;
    var t0 = ctx.currentTime + (opts.delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur + 0.02);
    var filter = ctx.createBiquadFilter();
    filter.type = opts.filterType || "bandpass";
    filter.frequency.value = opts.freq || 2000;
    filter.Q.value = opts.q || 1;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(opts.gain || 0.3, t0 + (opts.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    if (opts.toRoom) {
      var send = ctx.createGain();
      send.gain.value = opts.toRoom;
      filter.connect(send);
      send.connect(room());
    }
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  function tone(opts) {
    if (!ready()) {
      return;
    }
    var dur = opts.duration || 0.15;
    var t0 = ctx.currentTime + (opts.delay || 0);
    var osc = ctx.createOscillator();
    osc.type = opts.type || "sine";
    osc.frequency.setValueAtTime(opts.freq || 800, t0);
    if (opts.freqTo) {
      osc.frequency.exponentialRampToValueAtTime(opts.freqTo, t0 + dur);
    }
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(opts.gain || 0.2, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function sweep(opts) {
    if (!ready()) {
      return;
    }
    var dur = opts.duration || 0.7;
    var t0 = ctx.currentTime + (opts.delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur + 0.05);
    var filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(opts.from, t0);
    filter.frequency.linearRampToValueAtTime(opts.to, t0 + dur * 0.65);
    filter.frequency.linearRampToValueAtTime(opts.from * 0.85, t0 + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(opts.gain || 0.16, t0 + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  function footsteps(totalMs) {
    if (!ready()) {
      return;
    }
    var stepMs = 860;
    var steps = Math.max(1, Math.round(totalMs / stepMs));
    var at = 0;
    for (var i = 0; i < steps; i++) {
      (function (i, at) {
        var t = steps > 1 ? i / (steps - 1) : 1;
        var level = 0.06 + t * 0.6;
        var bright = 500 + t * 1900;
        window.setTimeout(function () {
          burst({ duration: 0.06, filterType: "lowpass", freq: bright, q: 0.6, gain: level * 0.8, attack: 0.012, toRoom: 0.5 });
          burst({ duration: 0.13, filterType: "lowpass", freq: 150 + t * 110, q: 0.7, gain: level * 1.35, attack: 0.01, toRoom: 0.35 });
          burst({ duration: 0.09, filterType: "lowpass", freq: bright * 0.4, gain: level * 0.55, attack: 0.015, delay: 0.07, toRoom: 0.45 });
        }, at);
      })(i, at);
      at += stepMs * (i % 2 ? 1.04 : 0.96);
    }
    var turnAt = at + stepMs * 0.45;
    window.setTimeout(function () {
      sweep({ from: 1400, to: 2600, duration: 0.45, gain: 0.05 });
      burst({ duration: 0.12, filterType: "lowpass", freq: 900, q: 0.5, gain: 0.08, attack: 0.03, delay: 0.1 });
    }, turnAt);
    window.setTimeout(function () {
      burst({ duration: 0.08, filterType: "lowpass", freq: 1500, q: 0.6, gain: 0.34, attack: 0.02, toRoom: 0.4 });
      burst({ duration: 0.16, filterType: "lowpass", freq: 230, q: 0.7, gain: 0.55, attack: 0.02, toRoom: 0.3 });
      burst({ duration: 0.2, filterType: "bandpass", freq: 700, q: 0.8, gain: 0.07, attack: 0.05, delay: 0.1 });
    }, turnAt + stepMs * 0.75);
    return turnAt + stepMs * 0.75 + 300;
  }

  var PLAYLIST = [
    { file: "jelly-bean-blues-1924.mp3", artist: "Ma Rainey & Her Georgia Band (with Louis Armstrong)", title: "Jelly Bean Blues", year: 1924 },
    { file: "downhearted-blues-1923.mp3", artist: "Bessie Smith", title: "Downhearted Blues", year: 1923 },
    { file: "crazy-blues-1920.mp3", artist: "Mamie Smith & Her Jazz Hounds", title: "Crazy Blues", year: 1920 },
    { file: "gulf-coast-blues-1923.mp3", artist: "Bessie Smith", title: "Gulf Coast Blues", year: 1923 },
    { file: "downhearted-blues-1922-alberta-hunter.mp3", artist: "Alberta Hunter", title: "Downhearted Blues", year: 1922 },
  ];
  var SHUFFLE = false;
  if (SHUFFLE) {
    for (var s = PLAYLIST.length - 1; s > 0; s--) {
      var r = Math.floor(Math.random() * (s + 1));
      var tmp = PLAYLIST[s]; PLAYLIST[s] = PLAYLIST[r]; PLAYLIST[r] = tmp;
    }
  }
  var trackIndex = 0;
  var playing = false;
  var onTrack = null;

  function crackleBuffer() {
    var seconds = 7;
    var buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < data.length; i++) {
      var r = Math.random();
      if (r < 0.0006) {
        data[i] = (Math.random() * 2 - 1) * 0.5;
      } else if (r < 0.00065) {
        for (var k = 0; k < 40 && i + k < data.length; k++) {
          data[i + k] = (Math.random() * 2 - 1) * Math.exp(-k / 8);
        }
      }
    }
    return buf;
  }

  var BEHIND_DOOR_LEVEL = 0.15;
  var BEHIND_DOOR_CUTOFF = 1700;

  function buildPhonograph() {
    if (phono) {
      return phono;
    }
    var layer = function (buf, type, freq, level) {
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      var filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      var g = ctx.createGain();
      g.gain.value = level;
      src.connect(filter);
      filter.connect(g);
      src.start();
      return g;
    };
    var hissGain = layer(noiseBuffer(3), "bandpass", 1500, 0.018);
    var crackleGain = layer(crackleBuffer(), "highpass", 700, 0.38);
    var rumbleGain = layer(noiseBuffer(3), "lowpass", 90, 0.2);

    var audioEl = new Audio();
    audioEl.loop = false;
    audioEl.preload = "none";
    var needle = ctx.createMediaElementSource(audioEl);
    var recordGain = ctx.createGain();
    recordGain.gain.value = 1;
    needle.connect(recordGain);

    var distanceFilter = ctx.createBiquadFilter();
    distanceFilter.type = "lowpass";
    distanceFilter.frequency.value = 500;
    var level = ctx.createGain();
    level.gain.value = 0;

    hissGain.connect(distanceFilter);
    crackleGain.connect(distanceFilter);
    rumbleGain.connect(distanceFilter);
    recordGain.connect(distanceFilter);
    distanceFilter.connect(level);
    level.connect(master);

    audioEl.addEventListener("ended", function () {
      next();
    });

    phono = { audio: audioEl, level: level, distanceFilter: distanceFilter, recordGain: recordGain };
    return phono;
  }

  function currentTrack() {
    return PLAYLIST[trackIndex];
  }

  function loadTrack(index, autoplay) {
    trackIndex = ((index % PLAYLIST.length) + PLAYLIST.length) % PLAYLIST.length;
    var p = buildPhonograph();
    p.audio.pause();
    p.audio.src = "audio/" + PLAYLIST[trackIndex].file;
    p.audio.currentTime = 0;
    if (autoplay) {
      p.audio.play();
    }
    if (onTrack) {
      onTrack(currentTrack());
    }
  }

  function play() {
    if (!ctx && !unlock()) {
      return;
    }
    var p = buildPhonograph();
    if (!p.audio.src) {
      loadTrack(trackIndex, false);
    }
    playing = true;
    p.audio.play();
    var now = ctx.currentTime;
    p.level.gain.cancelScheduledValues(now);
    p.level.gain.setValueAtTime(p.level.gain.value, now);
    p.level.gain.linearRampToValueAtTime(BEHIND_DOOR_LEVEL, now + 0.8);
    p.distanceFilter.frequency.setValueAtTime(BEHIND_DOOR_CUTOFF, now);
  }

  function stop() {
    if (!ctx) {
      return;
    }
    playing = false;
    var p = buildPhonograph();
    var now = ctx.currentTime;
    p.level.gain.cancelScheduledValues(now);
    p.level.gain.setValueAtTime(p.level.gain.value, now);
    p.level.gain.linearRampToValueAtTime(0.0001, now + 0.9);
    window.setTimeout(function () {
      if (!playing) {
        p.audio.pause();
      }
    }, 900);
  }

  function next() {
    loadTrack(trackIndex + 1, playing);
  }

  function phonographArrive(ms) {
    if (!ready()) {
      return;
    }
    loadTrack(trackIndex, true);
    playing = true;
    var p = buildPhonograph();
    var now = ctx.currentTime;
    var secs = ms / 1000;
    var NEEDLE_S = 1.4;
    var SWELL_S = 3.2;
    function sCurve(from, to, n) {
      var c = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var x = i / (n - 1);
        c[i] = from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * x));
      }
      return c;
    }
    p.level.gain.cancelScheduledValues(now);
    p.level.gain.setValueCurveAtTime(sCurve(0.0001, BEHIND_DOOR_LEVEL, 64), now + 0.2, Math.max(0.5, secs - 0.2));
    p.recordGain.gain.cancelScheduledValues(now);
    p.recordGain.gain.setValueAtTime(0, now);
    p.recordGain.gain.setValueCurveAtTime(sCurve(0, 1, 64), now + NEEDLE_S, SWELL_S);
    p.distanceFilter.frequency.setValueAtTime(280, now);
    p.distanceFilter.frequency.exponentialRampToValueAtTime(BEHIND_DOOR_CUTOFF, now + secs);
  }

  // Silver Monkey: a struck gong. Inharmonic partials, each fading at its own rate.
  function gong(opts) {
    if (!ready()) {
      return;
    }
    var base = opts.freq || 98;
    var t0 = ctx.currentTime + (opts.delay || 0);
    var peak = opts.gain || 0.2;
    var send = ctx.createGain();
    send.gain.value = 0.5;
    send.connect(room());
    [[1, 1, 6.5], [1.48, 0.6, 5], [2.08, 0.45, 4], [2.67, 0.3, 3.2], [3.6, 0.2, 2.4], [4.4, 0.12, 1.8]].forEach(function (p) {
      var osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(base * p[0] * 1.004, t0);
      osc.frequency.exponentialRampToValueAtTime(base * p[0], t0 + 1.2);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak * p[1], t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + p[2]);
      osc.connect(g);
      g.connect(master);
      g.connect(send);
      osc.start(t0);
      osc.stop(t0 + p[2] + 0.05);
    });
    burst({ duration: 0.06, filterType: "lowpass", freq: 600, gain: peak * 0.6, delay: opts.delay || 0, toRoom: 0.3 });
  }

  // Silver Monkey: one breathy flute note (a soft triangle, vibrato, breath noise).
  function flute(opts) {
    if (!ready()) {
      return;
    }
    var f = opts.freq || 440;
    var dur = opts.duration || 1.2;
    var t0 = ctx.currentTime + (opts.delay || 0);
    var peak = opts.gain || 0.05;
    var osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(opts.from || f, t0);
    if (opts.from) {
      osc.frequency.exponentialRampToValueAtTime(f, t0 + 0.12);
    }
    var lfo = ctx.createOscillator();
    lfo.frequency.value = 5.2;
    var depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t0);
    depth.gain.linearRampToValueAtTime(f * 0.007, t0 + Math.min(0.6, dur * 0.5));
    lfo.connect(depth);
    depth.connect(osc.frequency);
    var tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = f * 3;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.12);
    g.gain.setValueAtTime(peak, t0 + Math.max(0.13, dur - 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(tone);
    tone.connect(g);
    var air = ctx.createBufferSource();
    air.buffer = noiseBuffer(dur + 0.05);
    var airF = ctx.createBiquadFilter();
    airF.type = "bandpass";
    airF.frequency.value = f * 2;
    airF.Q.value = 1.5;
    var airG = ctx.createGain();
    airG.gain.setValueAtTime(0.0001, t0);
    airG.gain.exponentialRampToValueAtTime(peak * 0.35, t0 + 0.06);
    airG.gain.exponentialRampToValueAtTime(peak * 0.12, t0 + 0.3);
    airG.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    air.connect(airF);
    airF.connect(airG);
    airG.connect(g);
    g.connect(master);
    var send = ctx.createGain();
    send.gain.value = 0.55;
    g.connect(send);
    send.connect(room());
    osc.start(t0);
    lfo.start(t0);
    air.start(t0);
    osc.stop(t0 + dur + 0.05);
    lfo.stop(t0 + dur + 0.05);
    air.stop(t0 + dur + 0.05);
  }

  function playVoice(name) {
  }

  var SFX_BOOST = 1.8;
  function loud(o) {
    var c = {};
    for (var k in o) { c[k] = o[k]; }
    c.gain = Math.min(0.95, (o.gain || 0.2) * SFX_BOOST);
    return c;
  }

  return {
    unlock: unlock,
    ready: ready,
    toggleMuted: toggleMuted,
    isMuted: function () { return muted; },
    burst: function (o) { return burst(loud(o)); },
    tone: function (o) { return tone(loud(o)); },
    sweep: function (o) { return sweep(loud(o)); },
    gong: function (o) { return gong(o); },
    flute: function (o) { return flute(o); },
    footsteps: footsteps,
    phonographArrive: phonographArrive,
    playVoice: playVoice,
    player: {
      play: play,
      stop: stop,
      next: next,
      current: currentTrack,
      isPlaying: function () { return playing; },
      onTrackChange: function (fn) { onTrack = fn; }
    }
  };
})();

(function () {
  "use strict";

  document.documentElement.classList.add("js");

  function pause(ms) {
    return reduceMotion.matches ? 0 : ms;
  }

  var lamp = document.querySelector(".lamp");

  function scheduleFlicker() {
    var wait = 7000 + Math.random() * 11000;
    window.setTimeout(flicker, wait);
  }

  function flicker() {
    if (!reduceMotion.matches) {
      lamp.classList.add("is-flickering");
      window.setTimeout(function () {
        lamp.classList.remove("is-flickering");
      }, 90);

      if (Math.random() < 0.33) {
        window.setTimeout(function () {
          lamp.classList.add("is-flickering");
        }, 180);
        window.setTimeout(function () {
          lamp.classList.remove("is-flickering");
        }, 250);
      }
    }
    scheduleFlicker();
  }

  if (lamp) {
    scheduleFlicker();
  }

  var doorSlab      = document.querySelector(".door-slab");
  var listCard      = doorSlab ? DoorList.panel() : null;
  var knockLow       = document.querySelector(".knock-zone--low");
  var knockHigh      = document.querySelector(".knock-zone--high");
  var handle         = document.querySelector(".handle");
  var notice         = document.querySelector(".knock-notice");
  var lowerPanel     = document.querySelector(".lower-panel");
  var card           = document.getElementById("contact");
  var cardName       = document.getElementById("card-name");
  var brochure       = document.getElementById("brochure");
  var underDoor      = document.querySelector(".under-door");
  var brochureName   = document.getElementById("brochure-name");
  var plate          = document.querySelector(".appointment-plate");
  var plateForm      = document.querySelector(".appointment-form");
  var plateInput     = document.getElementById("appointment-password");
  var plateRefusal   = document.querySelector(".appointment-refusal");
  var plateClose     = document.querySelector(".appointment-close");

  if (!doorSlab || !knockLow || !knockHigh || !handle || !card || !brochure || !plate) {
    return;
  }

  var busy = false;

  knockLow.hidden = false;
  knockHigh.hidden = false;
  plate.hidden = false;

  handle.removeAttribute("aria-hidden");
  handle.setAttribute("role", "button");
  handle.setAttribute("tabindex", "0");
  handle.setAttribute("aria-label", SIDE_DOOR ? "Open the door" : "Try the handle: by appointment only");

  function anyPanelOpen() {
    return card.classList.contains("is-open") || brochure.classList.contains("is-open") || listCard.classList.contains("is-open");
  }

  function anyOverlayOpen() {
    return anyPanelOpen() || plate.classList.contains("is-open");
  }

  function openOverlay(el, focusTarget) {
    el.classList.add("is-open");
    document.body.classList.add("overlay-is-open");
    if (focusTarget) {
      focusTarget.focus({ preventScroll: true });
    }
  }

  function closeOverlay(el, focusTarget) {
    el.classList.remove("is-open");
    if (!anyOverlayOpen()) {
      document.body.classList.remove("overlay-is-open");
    }
    if (focusTarget) {
      focusTarget.focus({ preventScroll: true });
    }
  }

  function showNotice(text) {
    notice.textContent = "";
    var strong = document.createElement("strong");
    strong.textContent = text;
    notice.appendChild(strong);
    notice.classList.add("is-shown");
  }

  function hideNotice() {
    notice.classList.remove("is-shown");
    notice.textContent = "";
  }

  function closeCard() {
    closeOverlay(card, knockHigh);
    lowerPanel.classList.remove("is-delivering");
    hideNotice();
  }

  function closeBrochure() {
    closeOverlay(brochure, knockLow);
    lowerPanel.classList.remove("is-delivering");
    hideNotice();
  }

  function closeList() {
    closeOverlay(listCard, knockHigh);
  }

  /* The card slides out from under the door, then grows into the pop-up by itself (owner, 2026-12-17). */
  function slideAndGrow(panel, focusTarget, label) {
    var tag = underDoor && underDoor.querySelector("span");
    if (!underDoor) { openOverlay(panel, focusTarget); return; }
    tag.textContent = label;
    underDoor.classList.add("is-out");
    Hallway.sweep({ duration: 0.7, from: 1200, to: 2600, gain: 0.14 });
    window.setTimeout(function () {
      if (!underDoor.classList.contains("is-out") || anyOverlayOpen()) { return; }
      underDoor.classList.remove("is-out");
      hideNotice();
      lowerPanel.classList.remove("is-delivering");
      openOverlay(panel, focusTarget);
    }, pause(1250));
  }

  function knock(zone) {
    if (busy || anyOverlayOpen()) {
      return;
    }
    busy = true;

    doorSlab.classList.remove("is-knocking");
    void doorSlab.offsetWidth;
    doorSlab.classList.add("is-knocking");

    [45, 342, 639].forEach(function (t, k) {
      var d = pause(t) / 1000;
      if (SM_DOOR) {
        if (k === 0) {
          Hallway.gong({ freq: 98, gain: 0.22, delay: d });
        }
        return;
      }
      if (SE_DOOR) {
        Hallway.burst({ duration: 0.04, filterType: "lowpass", freq: 700, gain: 0.22, delay: d, toRoom: 0.1 });
        Hallway.tone({ freq: [660, 880, 1320][k], type: "square", duration: 0.07, gain: 0.04, delay: d + 0.02 });
        return;
      }
      Hallway.burst({ duration: 0.02, filterType: "highpass", freq: 3200, gain: 0.22, delay: d, toRoom: 0.15 });
      Hallway.tone({ freq: 2400, type: "triangle", duration: 0.12, gain: 0.09, delay: d + 0.01 });
    });

    var message = document.body.getAttribute("data-knock-message") || "you...\nand everyone else, kid";

    window.setTimeout(function () { showNotice(message); }, pause(1000));
    window.setTimeout(function () {
      lowerPanel.classList.add("is-delivering");
    }, pause(1900));
    window.setTimeout(function () {
      if (zone === "low") {
        openOverlay(card, cardName);
      } else if (underDoor) {
        slideAndGrow(brochure, brochureName, "Info");
        if (!SM_DOOR) {
          Hallway.playVoice("take-a-number");
        }
      }
      doorSlab.classList.remove("is-knocking");
      busy = false;
    }, pause(2500));
  }

  knockLow.addEventListener("click", function () {
    if (busy || anyOverlayOpen()) {
      return;
    }
    Hallway.burst({ duration: 0.03, filterType: "bandpass", freq: 2200, q: 3, gain: 0.22 });
    Hallway.tone({ freq: 1800, type: "triangle", duration: 0.18, gain: 0.07, delay: 0.02 });
    Hallway.burst({ duration: 0.09, filterType: "lowpass", freq: 500, gain: 0.16, delay: 0.22, toRoom: 0.2 });
    Hallway.playVoice("leave-a-message");
    openOverlay(card, cardName);
  });
  knockHigh.addEventListener("click", function () { knock("high"); });

  if (underDoor) {
    underDoor.hidden = false;
    underDoor.addEventListener("click", function () {
      underDoor.classList.remove("is-out");
      hideNotice();
      if (underDoor.querySelector("span").textContent === "Info") { openOverlay(brochure, brochureName); }
      else { openOverlay(listCard, listCard.querySelector("h2")); }
    });
  }

  listCard.querySelector(".panel-close").addEventListener("click", closeList);
  document.querySelectorAll('a[href="#list"]').forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      card.classList.remove("is-open");
      brochure.classList.remove("is-open");
      DoorList.seen();
      openOverlay(listCard, listCard.querySelector("h2"));
    });
  });
  DoorList.whenReady(function () {
    if (busy || anyOverlayOpen() || document.hidden || (underDoor && underDoor.classList.contains("is-out")) ||
        document.querySelector(".door").classList.contains("is-open") || document.body.classList.contains("se-leaving")) { return false; }
    slideAndGrow(listCard, listCard.querySelector("h2"), "List");
    return true;
  });

  var cardClose = card.querySelector(".panel-close");
  var brochureClose = brochure.querySelector(".panel-close");
  if (cardClose) {
    cardClose.addEventListener("click", closeCard);
  }
  if (brochureClose) {
    brochureClose.addEventListener("click", closeBrochure);
  }

  document.querySelectorAll('a[href="#contact"]').forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();   // or the tap-outside rule below closes what this opens
      if (brochure.classList.contains("is-open")) {
        closeBrochure();
      }
      openOverlay(card, cardName);
    });
  });

  document.querySelectorAll('a[href="#brochure"]').forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();   // or the tap-outside rule below closes what this opens
      if (card.classList.contains("is-open")) {
        closeCard();
      }
      openOverlay(brochure, brochureName);
    });
  });

  if (window.location.hash === "#contact") {
    openOverlay(card, cardName);
  } else if (window.location.hash === "#list") {
    DoorList.seen();
    openOverlay(listCard, listCard.querySelector("h2"));
  } else if (window.location.hash === "#brochure") {
    openOverlay(brochure, brochureName);
  }

  var lookingIn = false;
  function openAppointment() {
    if (busy) {
      return;
    }
    if (SM_DOOR) {
      if (anyPanelOpen()) {
        closeCard();
        closeBrochure();
      }
      Hallway.burst({ duration: 0.04, filterType: "lowpass", freq: 500, gain: 0.1 });
      [523, 659, 784, 1047].forEach(function (f, k) {
        Hallway.tone({ freq: f, type: "sine", duration: 1.6, gain: 0.04, delay: 0.3 + k * 0.22 });
      });
      document.dispatchEvent(new CustomEvent("sm-door-open"));
      return;
    }
    if (SE_DOOR) {
      if (anyPanelOpen()) {
        closeCard();
        closeBrochure();
      }
      var seEnter = plate.querySelector(".se-enter");
      if (seEnter && !lookingIn && !document.querySelector(".door:not(.door-ghost)").classList.contains("is-open")) {
        Hallway.tone({ freq: 523, type: "triangle", duration: 0.12, gain: 0.08 });
        Hallway.tone({ freq: 784, type: "triangle", duration: 0.2, gain: 0.08, delay: 0.1 });
        openOverlay(plate, seEnter);
        return;
      }
      lookingIn = false;
      Hallway.burst({ duration: 0.03, filterType: "highpass", freq: 3600, gain: 0.12 });
      Hallway.tone({ freq: 160, type: "sine", duration: 0.25, gain: 0.16, delay: 0.08 });
      Hallway.sweep({ from: 260, to: 700, duration: 1.2, gain: 0.06, delay: 0.25 });
      document.dispatchEvent(new CustomEvent("se-door-open"));
      return;
    }
    if (anyPanelOpen()) {
      closeCard();
      closeBrochure();
    }
    plateRefusal.textContent = "";
    Hallway.burst({ duration: 0.02, filterType: "highpass", freq: 3500, gain: 0.12 });
    Hallway.burst({ duration: 0.02, filterType: "highpass", freq: 3000, gain: 0.14, delay: 0.09 });
    Hallway.burst({ duration: 0.03, filterType: "highpass", freq: 4000, gain: 0.16, delay: 0.19 });
    Hallway.tone({ freq: 180, type: "sine", duration: 0.2, gain: 0.18, delay: 0.24 });
    [0.42, 0.5, 0.58].forEach(function (d) {
      Hallway.burst({ duration: 0.03, filterType: "bandpass", freq: 2600, q: 2, gain: 0.13, delay: d });
    });
    Hallway.playVoice("may-i-help-you");
    openOverlay(plate, plateInput);
  }

  function closeAppointment() {
    closeOverlay(plate, handle);
    plateRefusal.textContent = "";
  }

  handle.addEventListener("click", openAppointment);
  handle.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openAppointment();
    }
  });

  if (plateClose) {
    plateClose.addEventListener("click", closeAppointment);
  }

  var seLook = document.querySelector(".se-look");
  if (seLook) {
    document.body.appendChild(plate);
    seLook.addEventListener("click", function () {
      closeAppointment();
      lookingIn = true;
      openAppointment();
    });
    document.querySelector(".se-enter").addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        return;
      }
      e.preventDefault();
      var to = this.href;
      Hallway.sweep({ from: 260, to: 900, duration: 0.5, gain: 0.07 });
      document.body.classList.add("se-leaving");
      window.setTimeout(function () { window.location.href = to; }, reduceMotion.matches ? 0 : 550);
    });
    window.addEventListener("pageshow", function () { document.body.classList.remove("se-leaving"); });
  }

  function sha256Hex(text) {
    var bytes = new TextEncoder().encode(text);
    return crypto.subtle.digest("SHA-256", bytes).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ("0" + b.toString(16)).slice(-2);
      }).join("");
    });
  }

  function refuse() {
    plateRefusal.textContent = "The office is locked. By appointment only.";
    if (plateInput) {
      plateInput.value = "";
      plateInput.focus({ preventScroll: true });
    }
  }

  if (plateForm) {
    plateForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var key = window.DOOR_KEY_SHA256;
      var tried = plateInput ? plateInput.value : "";
      if (!tried || !window.crypto || !crypto.subtle) {
        refuse();
        return;
      }
      var typed = tried.trim().toLowerCase();
      Promise.resolve().then(function () {
        if (!window.Matchbook) {
          return false;
        }
        plateRefusal.textContent = "Trying the key...";
        return window.Matchbook.tryOpen(typed, "").then(function (dest) {
          if (!dest) {
            return false;
          }
          try { sessionStorage.setItem("file-pass", typed); } catch (err) {  }
          Hallway.burst({ duration: 0.03, filterType: "highpass", freq: 3200, gain: 0.14 });
          Hallway.tone({ freq: 140, type: "sine", duration: 0.35, gain: 0.2, delay: 0.12 });
          plateRefusal.textContent = "A file for you.";
          window.setTimeout(function () { window.location.href = dest; }, 1100);
          return "file";
        });
      }).then(function (hall) {
        return hall === "file";
      }).then(function (walked) {
        if (walked) {
          return null;
        }
        if (!key) {
          refuse();
          return null;
        }
        return sha256Hex(tried);
      }).then(function (hex) {
        if (hex === null || hex === undefined) {
          return;
        }
        if (hex !== key) {
          refuse();
          return;
        }
        Hallway.burst({ duration: 0.03, filterType: "highpass", freq: 3200, gain: 0.14 });
        Hallway.tone({ freq: 140, type: "sine", duration: 0.35, gain: 0.2, delay: 0.12 });
        Hallway.sweep({ from: 300, to: 900, duration: 1.1, gain: 0.08, delay: 0.4 });
        plateRefusal.textContent = "Come in.";
        window.setTimeout(function () {
          window.location.href = "office/";
        }, 1400);
      }, refuse);
    });
  }

  // Tapping anywhere off the door clears whatever is showing, one layer at a
  // time: the open card or plate first, then the knock note and the info card
  // under the door (owner, 2026-10-18).
  document.addEventListener("click", function (e) {
    if (busy) {
      return;
    }
    var t = e.target;
    if (!(t instanceof Element) ||
        t.closest(".door:not(.door-ghost), .door-panel.is-open, .appointment-plate.is-open, .walk-cue, .door-close, .site-footer, .entry-gate")) {
      return;
    }
    if (listCard.classList.contains("is-open")) {
      closeList();
    } else if (card.classList.contains("is-open")) {
      closeCard();
    } else if (brochure.classList.contains("is-open")) {
      closeBrochure();
    } else if (plate.classList.contains("is-open")) {
      closeAppointment();
    } else {
      hideNotice();
      lowerPanel.classList.remove("is-delivering");
      if (underDoor) {
        underDoor.classList.remove("is-out");
      }
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") {
      return;
    }
    if (listCard.classList.contains("is-open")) {
      closeList();
    } else if (card.classList.contains("is-open")) {
      closeCard();
    } else if (brochure.classList.contains("is-open")) {
      closeBrochure();
    } else if (plate.classList.contains("is-open")) {
      closeAppointment();
    } else {
      hideNotice();
      if (underDoor) {
        underDoor.classList.remove("is-out");
      }
    }
  });

})();

(function () {
  "use strict";

  var rfiSend = document.getElementById("rfi-send");
  var rfiNote = document.getElementById("rfi-note");
  var rfiEmail = document.getElementById("rfi-email");
  if (rfiSend && rfiNote) {
    /* One email field does both jobs: a note, the list, or the two together (owner, 2026-12-17). */
    var also = document.createElement("label");
    also.className = "also-list";
    also.innerHTML = '<input type="checkbox" id="rfi-list"><span>Yes, email me ' + DoorList.name + ' news. I can leave any time.</span>';
    rfiNote.insertAdjacentElement("afterend", also);
    var alsoBox = also.querySelector("input");
    rfiSend.addEventListener("click", function () {
      var hint = document.querySelector(".rfi-hint");
      var text = rfiNote.value.trim();
      var d = rfiSend.dataset;
      if (!text && !alsoBox.checked) {
        if (hint) hint.textContent = d.empty || "Write a line or two first, then leave the note.";
        rfiNote.focus();
        return;
      }
      var subject = encodeURIComponent(d.subject || "Request for info (matchburnlux.com)");
      var from = rfiEmail ? rfiEmail.value.trim() : "";
      var body = encodeURIComponent(from ? text + "\n\nReply to: " + from : text);
      function byMail(line) {
        window.location.href = "mailto:" + (d.to || "ignite@matchburnlux.com") + "?subject=" + subject + "&body=" + body;
        if (hint) hint.textContent = line || d.sent || "Your email app should open with the note ready to send.";
      }
      /* Every door: the note goes straight to the Bench. If the Bench is asleep, fall back to email. */
      var W = SE_DOOR ? ["Add your email first, so the crew can answer.", "Pinging the Bench...", "Ping received. It's on the Bench, and the crew will answer by email.", "The Bench is asleep. Your mail client should open with the note instead."]
        : SM_DOOR ? ["Add your email first, so we can answer.", "Sending...", "Received. We'll answer by email.", "We can't take it here right now. Your mail client should open with the note instead."]
        : ["Add your email first, so the office can answer.", "Through the slot...", "The office has your note, and will answer by email.", "The slot is stuck. Your email app should open with the note instead."];
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(from)) {
        if (hint) hint.textContent = W[0];
        rfiEmail.focus();
        return;
      }
      var trap = document.getElementById("rfi-website");
      var page = document.querySelector(".door") ? DoorList.key + "-door" : "contact-page";
      function joinToo(line) {
        if (!alsoBox.checked) { return; }
        return DoorList.send(from, page, trap ? trap.value : "").then(function (got) {
          if (got !== "sent") { throw new Error("list"); }
          alsoBox.checked = false;
          if (hint) hint.textContent = line + "You're on the list.";
        }).catch(function () { if (hint) hint.textContent = line + "We couldn't add you to the list just now. Try again later."; });
      }
      if (!text) {
        rfiSend.disabled = true;
        joinToo("").then(function () { rfiSend.disabled = false; });
        return;
      }
      var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 9000);
      rfiSend.disabled = true;
      if (hint) hint.textContent = W[1];
      fetch(BENCH + "/ping", { method: "POST", signal: stop.signal, credentials: "omit",
        body: new URLSearchParams({ email: from, note: text, website: trap ? trap.value : "", from: page }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (j.say === "sent") { rfiNote.value = ""; if (hint) hint.textContent = W[2]; return joinToo(W[2] + " "); }
          else if (j.say === "email") { if (hint) hint.textContent = "That email doesn't look right. Check it and try again."; rfiEmail.focus(); }
          else if (j.say === "busy") { if (hint) hint.textContent = "That's a lot of notes. Try again in an hour."; }
          else { throw new Error("unexpected"); }
        })
        .catch(function () { byMail(W[3]); })
        .then(function () { clearTimeout(timer); rfiSend.disabled = false; });
    });
  }

})();

(function () {
  "use strict";

  var button = document.querySelector(".sound-switch");
  if (!button) {
    return;
  }
  button.hidden = false;

  function paint() {
    var on = !Hallway.isMuted();
    button.setAttribute("aria-label", on ? "Sound on (press to mute)" : "Sound off (press to unmute)");
    button.setAttribute("aria-pressed", String(on));
  }

  button.addEventListener("click", function () {
    Hallway.toggleMuted();
    paint();
  });

  paint();
})();

(function () {
  "use strict";

  var playBtn = document.getElementById("deck-play");
  var stopBtn = document.getElementById("deck-stop");
  var nextBtn = document.getElementById("deck-next");
  var tickerText = document.getElementById("ticker-text");
  var tickerLive = document.getElementById("ticker-live");
  if (!playBtn || !stopBtn || !nextBtn || !tickerText) {
    return;
  }
  playBtn.hidden = false;
  stopBtn.hidden = false;
  nextBtn.hidden = false;
  tickerText.parentElement.hidden = false;

  function paintTrack(track) {
    var label = track.artist + " · " + track.title + " (" + track.year + ")";
    tickerText.textContent = label + "    —    " + label;
    if (tickerLive) {
      tickerLive.textContent = "Now playing: " + label;
    }
    tickerText.classList.remove("is-scrolling");
    void tickerText.offsetWidth;
    tickerText.classList.add("is-scrolling");
  }

  Hallway.player.onTrackChange(paintTrack);
  paintTrack(Hallway.player.current());

  playBtn.addEventListener("click", function () { Hallway.player.play(); });
  stopBtn.addEventListener("click", function () { Hallway.player.stop(); });
  nextBtn.addEventListener("click", function () { Hallway.player.next(); });
})();

(function () {
  "use strict";

  var gate = document.getElementById("entry-gate");
  if (!gate) {
    return;
  }

  var walkedIn = false;
  try {
    walkedIn = (SE_DOOR && sessionStorage.getItem("mbl-walk") === "1") ||
               (SM_DOOR && sessionStorage.getItem("mbl-walk-left") === "1");
    sessionStorage.removeItem("mbl-walk");
    sessionStorage.removeItem("mbl-walk-left");
  } catch (err) {  }
  var walkedBack = false;
  try {
    walkedBack = !SIDE_DOOR && (sessionStorage.getItem("se-walk") === "1" || sessionStorage.getItem("sm-walk") === "1");
    sessionStorage.removeItem("se-walk");
    sessionStorage.removeItem("sm-walk");
  } catch (err) {  }
  if (walkedBack) {
    var wakeBack = function () {
      Hallway.unlock();
      if (!Hallway.player.isPlaying()) {
        Hallway.player.play();
      }
      document.removeEventListener("pointerdown", wakeBack, true);
      document.removeEventListener("keydown", wakeBack, true);
    };
    document.addEventListener("pointerdown", wakeBack, true);
    document.addEventListener("keydown", wakeBack, true);
    return;
  }
  if (walkedIn) {
    document.addEventListener("DOMContentLoaded", function () {
      document.dispatchEvent(new CustomEvent(SM_DOOR ? "sm-enter" : "se-enter"));
    });
    var wake = function () {
      Hallway.unlock();
      if (SM_DOOR || !document.querySelector(".radio.is-on")) {
        document.dispatchEvent(new CustomEvent(SM_DOOR ? "sm-enter" : "se-enter"));
      }
      document.removeEventListener("pointerdown", wake, true);
      document.removeEventListener("keydown", wake, true);
    };
    document.addEventListener("pointerdown", wake, true);
    document.addEventListener("keydown", wake, true);
    return;
  }
  gate.hidden = false;

  var opened = false;
  var ARRIVAL_MS = 7000;

  function enter(ev) {
    if (opened) {
      return;
    }
    opened = true;
    Hallway.unlock();
    if (SIDE_DOOR) {
      document.dispatchEvent(new CustomEvent(SM_DOOR ? "sm-enter" : "se-enter"));
    }
    var walkMs = SIDE_DOOR ? ARRIVAL_MS : (Hallway.footsteps(ARRIVAL_MS) || ARRIVAL_MS);
    if (!SIDE_DOOR) {
      Hallway.phonographArrive(ARRIVAL_MS);
    }

    var STEP_MS = 860;
    var hallway = document.querySelector(".hallway");
    if (hallway && !reduceMotion.matches) {
      hallway.style.setProperty("--walk-ms", walkMs + "ms");
      hallway.style.setProperty("--step-ms", STEP_MS + "ms");
      hallway.style.setProperty("--steps", String(Math.round(ARRIVAL_MS / STEP_MS)));
      hallway.classList.add("is-arriving");
    }

    // Owner 2026-12-10: the tap lights a fuse at once; it sparks at the words,
    // then the black fades through golden light into the hallway, 7 s in all.
    if (reduceMotion.matches || SIDE_DOOR) {
      gate.classList.add("is-fading");
      var fadeCss = getComputedStyle(gate).getPropertyValue("--gate-fade").trim();
      var fadeMs = parseFloat(fadeCss) * (/ms$/.test(fadeCss) ? 1 : 1000) || 7000;
      window.setTimeout(function () { gate.hidden = true; }, reduceMotion.matches ? 400 : fadeMs);
      return;
    }
    var words = gate.getBoundingClientRect();
    var range = document.createRange();
    range.selectNodeContents(gate);
    var t = range.getBoundingClientRect();
    var x1 = t.width ? t.left + t.width / 2 : words.width / 2;
    var y1 = t.height ? t.top + t.height / 2 : words.height / 2;
    var x0 = (ev && ev.detail) ? ev.clientX : x1 - Math.min(words.width * 0.35, 260);
    var y0 = (ev && ev.detail) ? ev.clientY : y1 + 60;
    if (Math.hypot(x1 - x0, y1 - y0) < 60) {
      x0 = x1 - Math.min(words.width * 0.3, 220);
      y0 = y1 + 70;
    }
    var len = Math.hypot(x1 - x0, y1 - y0);
    var ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;

    var glow = document.createElement("span");
    glow.className = "gate-gold";
    glow.style.setProperty("--gx", x1 + "px");
    glow.style.setProperty("--gy", y1 + "px");
    var fuse = document.createElement("span");
    fuse.className = "gate-fuse";
    fuse.style.left = x0 + "px";
    fuse.style.top = y0 + "px";
    fuse.style.width = len + "px";
    fuse.style.transform = "rotate(" + ang + "deg)";
    var spark = document.createElement("span");
    spark.className = "gate-spark";
    fuse.appendChild(spark);
    var burst = document.createElement("span");
    burst.className = "gate-burst";
    burst.style.left = x1 + "px";
    burst.style.top = y1 + "px";
    gate.appendChild(glow);
    gate.appendChild(fuse);
    gate.appendChild(burst);
    Hallway.burst({ duration: 0.05, filterType: "highpass", freq: 3200, gain: 0.12 });
    gate.classList.add("is-lit");
    window.setTimeout(function () {
      gate.hidden = true;
    }, 7000);
  }

  gate.addEventListener("click", enter);
  gate.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      enter();
    }
  });
})();

(function () {
  "use strict";
  var zones = SM_DOOR ? [
    [".knock-zone--high", DOOR_BASE + "img/sm-gong.svg", "touch-fist"],
    [".knock-zone--low", DOOR_BASE + "img/sm-scroll.svg", "touch-letter"],
    [".handle", DOOR_BASE + "img/sm-key.svg", "touch-key"]
  ] : SE_DOOR ? [
    [".knock-zone--high", DOOR_BASE + "img/se-gamepad.svg", "touch-fist"],
    [".knock-zone--low", DOOR_BASE + "img/se-chat.svg", "touch-letter"],
    [".handle", DOOR_BASE + "img/se-power.svg", "touch-key"]
  ] : [
    [".knock-zone--high", DOOR_BASE + "img/fist.svg", "touch-fist"],
    [".knock-zone--low", DOOR_BASE + "img/letter.svg", "touch-letter"],
    [".handle", DOOR_BASE + "img/key.svg", "touch-key"]
  ];
  zones.forEach(function (z) {
    var el = document.querySelector(z[0]);
    if (!el) {
      return;
    }
    el.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "touch" && e.pointerType !== "pen") {
        return;
      }
      var img = document.createElement("img");
      img.src = z[1];
      img.alt = "";
      img.className = "touch-icon " + z[2];
      img.style.left = e.clientX + "px";
      img.style.top = e.clientY + "px";
      document.body.appendChild(img);
      window.setTimeout(function () { img.remove(); }, 900);
    });
  });
})();

(function () {
  "use strict";
  // Nature first: Silver Monkey is the first door up the hall, left of Matchburn LUX.
  if (SIDE_DOOR || !document.querySelector(".hallway")) {
    return;
  }
  showWalkCue(function () {
    walkAcross({ dir: "left", lettering: SM_GLASS, bamboo: true, dest: DOOR_BASE + "SilverMonkey/", flag: "mbl-walk-left" });
  }, "left", "Walk up the hall to Silver Monkey");
  // No passcode for Spr1ngChkn Enterprises any more (owner, 2026-10-18): the
  // walking figure on the right wall is always there.
  showWalkCue(function () {
    walkAcross({ dir: "right", lettering: SE_GLASS, glow: true, dest: DOOR_BASE + "Spr1ngChknEnt/", flag: "mbl-walk" });
  }, "right", "Walk down the hall to Spr1ngChkn Enterprises");
})();

// Close the door again on the side doors (owner, 2026-10-18).
(function () {
  "use strict";
  if (!SIDE_DOOR) {
    return;
  }
  var hallway = document.querySelector(".hallway");
  var door = document.querySelector(".door:not(.door-ghost)");
  if (!hallway || !door) {
    return;
  }
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "door-close";
  btn.textContent = "Close the door";
  btn.hidden = true;
  hallway.appendChild(btn);

  document.addEventListener(SM_DOOR ? "sm-door-open" : "se-door-open", function () {
    window.setTimeout(function () {
      if (door.classList.contains("is-open")) {
        btn.hidden = false;
      }
    }, 1200);
  });

  function closeDoor() {
    if (!door.classList.contains("is-open")) {
      return;
    }
    door.classList.remove("is-open");
    btn.hidden = true;
    Hallway.burst({ duration: 0.04, filterType: "lowpass", freq: 260, gain: 0.16, delay: 1.2 });
    document.dispatchEvent(new CustomEvent("door-close"));
  }
  btn.addEventListener("click", closeDoor);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !document.querySelector(".door-panel.is-open, .appointment-plate:not([hidden])")) {
      closeDoor();
    }
  });
})();
