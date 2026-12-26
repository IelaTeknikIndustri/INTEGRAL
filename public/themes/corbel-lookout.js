/* =========================================================================
   INTEGRAL — Lookout Interactive Login + Corbel Theme/Analytics Engine
   Pure Vanilla JS (No Dependencies, Zero Backend Contract Changes)
   ========================================================================= */
(function () {
  "use strict";

  var PALETTE_STORAGE_KEY = "INTEGRAL_PALETTE";
  var VALID_PALETTES = ["ocean", "pastel", "sage", "mono"];
  var THEME_KEY = typeof THEME_STORAGE_KEY !== "undefined" ? THEME_STORAGE_KEY : "INTEGRAL_THEME";

  /* ── 1. Palette Manager (4 Built-in Palettes) ──────────────────────── */
  window.initPalette = function () {
    var saved = "ocean";
    try {
      var raw = localStorage.getItem(PALETTE_STORAGE_KEY);
      if (raw && VALID_PALETTES.indexOf(raw) > -1) saved = raw;
    } catch (e) { }
    document.documentElement.setAttribute("data-palette", saved);
    syncPaletteButtons(saved);
  };

  window.setPalette = function (pal, silent) {
    if (VALID_PALETTES.indexOf(pal) === -1) return;
    document.documentElement.setAttribute("data-palette", pal);
    try { localStorage.setItem(PALETTE_STORAGE_KEY, pal); } catch (e) { }
    syncPaletteButtons(pal);
    if (!silent && typeof window.showToast === "function") {
      var labels = { ocean: "Ocean", pastel: "Pastel", sage: "Sage", mono: "Mono" };
      window.showToast("Palet tema " + (labels[pal] || pal) + " aktif!", "info");
    }
  };

  function syncPaletteButtons(activePal) {
    document.querySelectorAll("[data-set-palette]").forEach(function (btn) {
      var p = btn.getAttribute("data-set-palette");
      btn.setAttribute("aria-checked", String(p === activePal));
    });
  }

  /* ── 2. Circular Wipe Dark/Light Mode Toggle + Logo Adaptation ─────── */
  var _origUpdateThemeIcons = window.updateThemeIcons;
  window.updateThemeIcons = function (theme) {
    if (typeof _origUpdateThemeIcons === "function") {
      _origUpdateThemeIcons(theme);
    } else {
      var icon = theme === "dark" ? "☀️" : "🌙";
      ["login-theme-toggle-icon", "theme-toggle-icon", "stu-theme-toggle-icon"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.innerText = icon;
      });
    }
    // Keep sidebar logo razor sharp on frosted light/dark surfaces
    var sideLogo = document.querySelector(".sidebar .brand-logo");
    if (sideLogo) {
      sideLogo.src = theme === "dark"
        ? "/brand/integral-logo-horizontal-white.svg"
        : "/brand/integral-logo-horizontal-dark.svg";
    }
  };

  window.toggleTheme = function (ev) {
    var cur = document.documentElement.getAttribute("data-theme") || "light";
    var nextTheme = cur === "dark" ? "light" : "dark";
    var apply = function () {
      document.documentElement.setAttribute("data-theme", nextTheme);
      try { localStorage.setItem(THEME_KEY, nextTheme); } catch (e) { }
      window.updateThemeIcons(nextTheme);
    };

    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (document.startViewTransition && !reduce) {
      var x = window.innerWidth - 48;
      var y = 32;
      if (ev && ev.currentTarget && ev.currentTarget.getBoundingClientRect) {
        var r = ev.currentTarget.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      } else if (ev && typeof ev.clientX === "number") {
        x = ev.clientX;
        y = ev.clientY;
      }
      var endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );
      var transition = document.startViewTransition(apply);
      transition.ready.then(function () {
        document.documentElement.animate(
          {
            clipPath: [
              "circle(0px at " + x + "px " + y + "px)",
              "circle(" + endRadius + "px at " + x + "px " + y + "px)"
            ]
          },
          {
            duration: 300,
            easing: "cubic-bezier(.22, 1, .36, 1)",
            pseudoElement: "::view-transition-new(root)"
          }
        );
      }).catch(function () { });
    } else {
      apply();
    }

    if (typeof window.showToast === "function") {
      window.showToast("Mode " + (nextTheme === "dark" ? "Gelap (Dark Mode)" : "Terang (Light Mode)") + " aktif!", "info");
    }
  };

  /* ── 3. Lookout Interactive SVG Character Engine ───────────────────── */
  var lookoutApi = null;

  window.initLookoutLogin = function () {
    var host = document.getElementById("lookout-host");
    var card = document.getElementById("lookout-card");
    var form = document.getElementById("login-form");
    var passInput = document.getElementById("login-pass");
    var showPassBtn = document.getElementById("show-password");
    var iconEye = document.getElementById("icon-eye");
    var iconEyeOff = document.getElementById("icon-eye-off");
    var browLeft = document.getElementById("brow-left");
    var browRight = document.getElementById("brow-right");
    var mouth = document.getElementById("mouth");
    var pupils = [document.getElementById("pupil-0"), document.getElementById("pupil-1")];
    var lids = [document.getElementById("lid-0"), document.getElementById("lid-1")];

    if (!host || !card || !form || !browLeft || !browRight || !mouth) return;

    var LID = { neutral: -30, reading: -32, secret: -20, peek: -38, happy: -25, sad: -27, sleepy: -13 };
    var BROWS = {
      neutral: { left: "translateY(0)", right: "translateY(0)" },
      reading: { left: "translateY(-1px)", right: "translateY(-1px)" },
      secret:  { left: "translateY(-2px) rotate(-6deg)", right: "translateY(-2px) rotate(6deg)" },
      peek:    { left: "translateY(-6px)", right: "translateY(-6px)" },
      happy:   { left: "translateY(-3px)", right: "translateY(-3px)" },
      sad:     { left: "translateY(2px) rotate(-14deg)", right: "translateY(2px) rotate(14deg)" },
      sleepy:  { left: "translateY(4px)", right: "translateY(4px)" }
    };
    var MOUTH = {
      neutral: "M52 91 Q60 93.5 68 91 Q60 93.5 52 91",
      reading: "M53 91 Q60 92.5 67 91 Q60 92.5 53 91",
      secret:  "M54 92 Q60 90 66 92 Q60 90 54 92",
      peek:    "M56 89 Q60 97 64 89 Q60 82 56 89",
      happy:   "M49 89 Q60 100 71 89 Q60 100 49 89",
      sad:     "M51 95 Q60 87.5 69 95 Q60 87.5 51 95",
      sleepy:  "M55 92 Q60 92.2 65 92 Q60 92.2 55 92"
    };

    var clamp = function (v, min, max) { return Math.min(max, Math.max(min, v)); };
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    var mirror = document.createElement("span");
    mirror.setAttribute("aria-hidden", "true");
    mirror.style.cssText = "position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:-9999px;pointer-events:none;";
    document.body.appendChild(mirror);
    var maskWidth = 0;

    function isVisible() {
      var lv = document.getElementById("login-view");
      return lv && lv.style.display !== "none" && host.offsetParent !== null;
    }

    function adoptFieldFont(el) {
      var cs = getComputedStyle(el);
      var props = ["fontFamily", "fontSize", "fontWeight", "fontStyle", "fontVariant", "fontStretch", "letterSpacing", "wordSpacing", "textTransform"];
      props.forEach(function (p) { mirror.style[p] = cs[p]; });
      mirror.textContent = "•";
      maskWidth = mirror.getBoundingClientRect().width;
    }

    function caretPoint(el) {
      var r = el.getBoundingClientRect();
      var cs = getComputedStyle(el);
      var centre = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      if (cs.direction === "rtl" || ["left", "start"].indexOf(cs.textAlign) === -1) return centre;
      var upTo = typeof el.selectionStart === "number" ? el.selectionStart : el.value.length;
      var w = 0;
      if (el.type === "password") {
        w = maskWidth * upTo;
      } else {
        mirror.textContent = el.value.slice(0, upTo);
        w = upTo ? mirror.getBoundingClientRect().width : 0;
      }
      var inset = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.borderLeftWidth) || 0);
      return { x: r.left + clamp(inset + w - el.scrollLeft, inset, r.width - 8), y: centre.y };
    }

    var gaze = { x: 0.45, y: 0.1 };
    var target = { x: 0.45, y: 0.1 };
    var lid = { y: LID.neutral, target: LID.neutral, blinkTo: null };
    var expr = "neutral";
    var mood = "auto";
    var rect = host.getBoundingClientRect();
    var focused = null;
    var pointer = null;
    var pointerDirty = false;
    var peekTarget = null;
    var sleepy = false;
    var raf = 0;
    var blinkTimer = 0;
    var idleTimer = 0;
    var peekTimer = 0;
    var decideTimer = 0;
    var moodTimer = 0;
    var lastArm = 0;
    var firstBlink = true;

    function paint() {
      pupils.forEach(function (p) {
        if (p) p.style.transform = "translate(" + (gaze.x * 6).toFixed(2) + "px, " + (gaze.y * 5).toFixed(2) + "px)";
      });
      lids.forEach(function (l) {
        if (l) l.style.transform = "translateY(" + lid.y.toFixed(2) + "px)";
      });
    }

    function aimAt(px, py) {
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height * 0.5;
      target.x = clamp((px - cx) / (rect.width * 1.6), -1, 1);
      target.y = clamp((py - cy) / (rect.height * 1.6), -1, 1);
    }

    function setExpr(next) {
      if (next === expr) return;
      expr = next;
      lid.target = LID[next];
      browLeft.style.transform = BROWS[next].left;
      browRight.style.transform = BROWS[next].right;
      mouth.setAttribute("d", MOUTH[next]);
    }

    function tick() {
      raf = 0;
      if (!isVisible()) return;
      if (pointerDirty) {
        pointerDirty = false;
        if (pointer && !focused && !peekTarget && !sleepy && mood === "auto") {
          aimAt(pointer.x, pointer.y);
        }
      }
      var lidGoal = lid.blinkTo !== null ? lid.blinkTo : lid.target;
      if (reduce.matches) {
        gaze.x = target.x;
        gaze.y = target.y;
        lid.y = lidGoal;
        paint();
        return;
      }
      gaze.x += (target.x - gaze.x) * 0.18;
      gaze.y += (target.y - gaze.y) * 0.18;
      lid.y += (lidGoal - lid.y) * (lid.blinkTo !== null ? 0.55 : 0.28);
      paint();
      var moving = Math.abs(target.x - gaze.x) > 0.002 || Math.abs(target.y - gaze.y) > 0.002 || Math.abs(lidGoal - lid.y) > 0.05;
      if (moving) raf = requestAnimationFrame(tick);
      else {
        gaze.x = target.x;
        gaze.y = target.y;
        lid.y = lidGoal;
        paint();
      }
    }

    function wake() {
      if (!raf && isVisible()) raf = requestAnimationFrame(tick);
    }

    function lookAway() {
      var f = focused ? focused.getBoundingClientRect() : null;
      var fieldIsRight = f ? (f.left + f.width / 2 > rect.left + rect.width / 2) : true;
      target.x = fieldIsRight ? -0.9 : 0.9;
      target.y = 0.55;
    }

    function decide() {
      if (!isVisible()) return;
      if (!rect || rect.width === 0) rect = host.getBoundingClientRect();
      var secretField = !!focused && focused.type === "password";
      if (mood !== "auto") setExpr(mood);
      else if (peekTarget) setExpr("peek");
      else if (secretField) setExpr("secret");
      else if (focused) setExpr("reading");
      else if (sleepy) setExpr("sleepy");
      else setExpr("neutral");

      if (peekTarget) {
        aimAt(peekTarget.x, peekTarget.y);
      } else if (expr === "secret") {
        lookAway();
      } else if (expr === "happy") {
        target.x = 0;
        target.y = 0.05;
      } else if (expr === "sad") {
        target.x = 0;
        target.y = 0.35;
      } else if (focused) {
        var p = caretPoint(focused);
        aimAt(p.x, p.y);
      } else if (expr === "sleepy") {
        target.x = 0;
        target.y = 0.5;
      } else if (pointer && mood === "auto") {
        aimAt(pointer.x, pointer.y);
      } else {
        target.x = 0.45;
        target.y = 0.1;
      }
      wake();
    }

    function scheduleDecide() {
      if (decideTimer) return;
      decideTimer = window.setTimeout(function () {
        decideTimer = 0;
        decide();
      }, 0);
    }

    function armIdle(force) {
      var now = performance.now();
      if (!force && now - lastArm < 800 && !sleepy) return;
      lastArm = now;
      window.clearTimeout(idleTimer);
      if (sleepy) {
        sleepy = false;
        scheduleDecide();
      }
      if (!reduce.matches) {
        idleTimer = window.setTimeout(function () {
          if (isVisible()) {
            sleepy = true;
            scheduleDecide();
          }
        }, 8000);
      }
    }

    function doBlink() {
      if (reduce.matches || document.hidden || !isVisible()) {
        scheduleBlink();
        return;
      }
      lid.blinkTo = 0;
      wake();
      window.setTimeout(function () {
        lid.blinkTo = null;
        wake();
        if (Math.random() < 0.18) blinkTimer = window.setTimeout(doBlink, 180);
        else scheduleBlink();
      }, 110);
    }

    function scheduleBlink() {
      window.clearTimeout(blinkTimer);
      if (reduce.matches) return;
      var delay = firstBlink ? 4500 + Math.random() * 2500 : 2600 + Math.random() * 3400;
      firstBlink = false;
      blinkTimer = window.setTimeout(doBlink, delay);
    }

    function peek(at, ms) {
      peekTarget = at;
      scheduleDecide();
      window.clearTimeout(peekTimer);
      peekTimer = window.setTimeout(function () {
        peekTarget = null;
        scheduleDecide();
      }, ms);
    }

    form.addEventListener("focusin", function (e) {
      var t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA") && t.type !== "checkbox") {
        focused = t;
        adoptFieldFont(focused);
        armIdle(true);
        scheduleDecide();
      }
    });
    form.addEventListener("focusout", function () {
      focused = null;
      scheduleDecide();
    });
    form.addEventListener("input", function () {
      armIdle(false);
      if (focused) scheduleDecide();
    });
    document.addEventListener("selectionchange", function () {
      if (focused && document.activeElement === focused) scheduleDecide();
    });
    window.addEventListener("pointermove", function (e) {
      if (!isVisible()) return;
      pointer = { x: e.clientX, y: e.clientY };
      pointerDirty = true;
      armIdle(false);
      wake();
    }, { passive: true });
    window.addEventListener("resize", function () {
      if (isVisible()) {
        rect = host.getBoundingClientRect();
        scheduleDecide();
      }
    });

    if (showPassBtn && passInput) {
      var isRevealed = false;
      showPassBtn.addEventListener("mousedown", function (e) { e.preventDefault(); });
      showPassBtn.addEventListener("click", function () {
        isRevealed = !isRevealed;
        passInput.type = isRevealed ? "text" : "password";
        showPassBtn.setAttribute("aria-pressed", String(isRevealed));
        showPassBtn.setAttribute("aria-label", isRevealed ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
        if (iconEye) iconEye.classList.toggle("hidden", isRevealed);
        if (iconEyeOff) iconEyeOff.classList.toggle("hidden", !isRevealed);
        var r = showPassBtn.getBoundingClientRect();
        peek({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, 1400);
      });
    }

    lookoutApi = {
      setMood: function (nextMood, durationMs) {
        mood = nextMood || "auto";
        window.clearTimeout(moodTimer);
        scheduleDecide();
        if (nextMood !== "auto" && durationMs > 0) {
          moodTimer = window.setTimeout(function () {
            mood = "auto";
            scheduleDecide();
          }, durationMs);
        }
      }
    };

    rect = host.getBoundingClientRect();
    armIdle(true);
    scheduleBlink();
    decide();
    paint();
  };

  window.setLookoutMood = function (nextMood, durationMs) {
    if (lookoutApi) lookoutApi.setMood(nextMood, durationMs);
  };

  /* ── 4. Corbel Real-Data SVG Analytics Engine ──────────────────────── */
  var ID_MONTHS = {
    jan: 0, januari: 0, feb: 1, februari: 1, mar: 2, maret: 2,
    apr: 3, april: 3, mei: 4, may: 4, jun: 5, juni: 5,
    jul: 6, juli: 6, agu: 7, agt: 7, agustus: 7, aug: 7,
    sep: 8, sept: 8, september: 8, okt: 9, oktober: 9, oct: 9,
    nov: 10, november: 10, des: 11, desember: 11, dec: 11
  };
  var SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

  function parseAnyDate(raw) {
    if (!raw) return null;
    var s = String(raw).trim();
    if (!s || s === "-") return null;

    // Try ISO first
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      var dIso = new Date(s);
      if (!isNaN(dIso.getTime())) return dIso;
    }

    // Format: "13 Nov 2026 14.24 WIB" or "10 Nov 2026"
    var m = s.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[\s,]+(\d{1,2})[.:](\d{2}))?/);
    if (m) {
      var mon = ID_MONTHS[m[2].toLowerCase()];
      if (typeof mon === "number") {
        var hh = m[4] ? parseInt(m[4], 10) : 10;
        var mm = m[5] ? parseInt(m[5], 10) : 0;
        return new Date(parseInt(m[3], 10), mon, parseInt(m[1], 10), hh, mm, 0);
      }
    }

    // Format: "10/11/2026"
    var m2 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (m2) {
      return new Date(parseInt(m2[3], 10), parseInt(m2[2], 10) - 1, parseInt(m2[1], 10), 10, 0, 0);
    }

    var fallback = new Date(s);
    return isNaN(fallback.getTime()) ? null : fallback;
  }

  window.renderCorbelAnalytics = function (st) {
    if (st) window.__cbLastState = st;
    var data = st || window.__cbLastState;
    var host = document.getElementById("cb-analytics-grid");
    if (!host || !data) return;

    var riwayat = Array.isArray(data.riwayat) ? data.riwayat : [];
    var bukuPinjam = Array.isArray(data.bukuPinjam) ? data.bukuPinjam : [];
    var bukuRusak = Array.isArray(data.bukuRusak) ? data.bukuRusak : [];
    var labLogs = Array.isArray(data.labLogs) ? data.labLogs : [];

    // ── A. 12-Month Bar Chart (Tren Peminjaman Bulanan) ───────────────
    var now = new Date();
    var buckets = [];
    for (var i = 11; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({ key: d.getFullYear() + "-" + d.getMonth(), label: SHORT_MONTHS[d.getMonth()], full: SHORT_MONTHS[d.getMonth()] + " " + d.getFullYear(), count: 0 });
    }
    var bucketMap = {};
    buckets.forEach(function (b) { bucketMap[b.key] = b; });

    var totalLoans12 = 0;
    riwayat.forEach(function (r) {
      var dt = parseAnyDate(r.tglPinjam);
      if (!dt) return;
      var k = dt.getFullYear() + "-" + dt.getMonth();
      if (bucketMap[k]) {
        bucketMap[k].count += 1;
        totalLoans12 += 1;
      }
    });

    var maxCount = Math.max.apply(null, buckets.map(function (b) { return b.count; }).concat([1]));
    var avgCount = totalLoans12 / 12;
    var avgPct = Math.min(95, (avgCount / maxCount) * 100);

    var barColsHtml = buckets.map(function (b) {
      var hPct = b.count === 0 ? 0 : Math.max(8, (b.count / maxCount) * 100);
      return (
        '<div class="cb-bar-col" title="' + b.full + ": " + b.count + ' transaksi">' +
          '<span class="cb-bar-val">' + b.count + '</span>' +
          '<div class="cb-bar-track"><div class="cb-bar-fill" style="height:' + hPct.toFixed(1) + '%;"></div></div>' +
          '<span class="cb-bar-lbl">' + b.label + '</span>' +
        '</div>'
      );
    }).join("");

    // ── B. Semi-Circle Gauge (Rasio Tepat Waktu / Lancar) ─────────────
    var totalTrx = riwayat.length;
    var lateCount = riwayat.filter(function (r) { return String(r.status || "").toLowerCase() === "terlambat"; }).length;
    var onTimePct = totalTrx === 0 ? 100 : Math.round(((totalTrx - lateCount) / totalTrx) * 100);
    var totalTicks = 36;
    var filledTicks = Math.round((onTimePct / 100) * totalTicks);
    var ticksHtml = "";
    for (var t = 0; t < totalTicks; t++) {
      var angle = Math.PI + (t / (totalTicks - 1)) * Math.PI;
      var r1 = 68, r2 = 84;
      var x1 = (100 + Math.cos(angle) * r1).toFixed(1);
      var y1 = (98 + Math.sin(angle) * r1).toFixed(1);
      var x2 = (100 + Math.cos(angle) * r2).toFixed(1);
      var y2 = (98 + Math.sin(angle) * r2).toFixed(1);
      var active = t < filledTicks;
      ticksHtml += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + (active ? "var(--cb-primary)" : "var(--cb-line-2)") + '" stroke-width="' + (active ? "4.5" : "3") + '" stroke-linecap="round" />';
    }
    var gaugeNote = totalTrx === 0
      ? "Belum ada transaksi tercatat."
      : (lateCount === 0
          ? "Seluruh " + totalTrx + " transaksi berjalan lancar tanpa keterlambatan."
          : (totalTrx - lateCount) + " dari " + totalTrx + " transaksi lancar (" + lateCount + " sedang terlambat).");

    // ── C. Activity Heatmap (7 Hari × 4 Slot Waktu) ───────────────────
    var days = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
    var slots = ["Pagi", "Siang", "Sore", "Lainnya"];
    var heat = [[0,0,0,0,0,0,0], [0,0,0,0,0,0,0], [0,0,0,0,0,0,0], [0,0,0,0,0,0,0]];
    var totalAct = 0;

    function addActivity(rawDate, hasRealTime) {
      var dt = parseAnyDate(rawDate);
      if (!dt) return;
      var dayIdx = (dt.getDay() + 6) % 7; // Mon=0..Sun=6
      var slotIdx = 3;
      if (hasRealTime) {
        var hr = dt.getHours();
        if (hr >= 6 && hr < 12) slotIdx = 0;
        else if (hr >= 12 && hr < 15) slotIdx = 1;
        else if (hr >= 15 && hr < 19) slotIdx = 2;
        else slotIdx = 3;
      } else {
        slotIdx = 1; // Default midday bucket for date-only loan logs
      }
      heat[slotIdx][dayIdx] += 1;
      totalAct += 1;
    }

    riwayat.forEach(function (r) {
      var hasTime = /\d{1,2}[.:]\d{2}/.test(String(r.tglPinjam || ""));
      addActivity(r.tglPinjam, hasTime);
    });
    labLogs.forEach(function (l) {
      addActivity(l.checkin_time, true);
    });

    var maxHeat = 1;
    heat.forEach(function (row) {
      row.forEach(function (v) { if (v > maxHeat) maxHeat = v; });
    });

    var heatHtml = '<div></div>' + days.map(function (dy) { return '<div class="cb-heat-lbl day">' + dy + '</div>'; }).join("");
    slots.forEach(function (sl, rIdx) {
      heatHtml += '<div class="cb-heat-lbl">' + sl + '</div>';
      days.forEach(function (dy, cIdx) {
        var v = heat[rIdx][cIdx];
        var level = 0;
        if (v > 0) {
          var ratio = v / maxHeat;
          level = ratio > 0.75 ? 4 : (ratio > 0.5 ? 3 : (ratio > 0.25 ? 2 : 1));
        }
        var txtColor = level >= 3 ? "#ffffff" : "var(--cb-text)";
        heatHtml += '<div class="cb-heat-cell" style="background:var(--cb-heat-' + level + '); color:' + (v > 0 ? txtColor : "transparent") + ';" title="' + dy + " • " + sl + ": " + v + ' aktivitas">' + (v > 0 ? v : "") + '</div>';
      });
    });

    // ── D. Donut Chart (Komposisi Koleksi) ────────────────────────────
    var cLit = bukuPinjam.filter(function (b) { return b.kategori === "Buku Literatur"; }).length;
    var cKp = bukuPinjam.filter(function (b) { return b.kategori === "Laporan KP"; }).length;
    var cSkr = bukuPinjam.filter(function (b) { return b.kategori === "Skripsi"; }).length;
    var cRsk = bukuRusak.length;
    var totalKol = cLit + cKp + cSkr + cRsk;

    var donutParts = [
      { label: "Buku Literatur", count: cLit, color: "var(--cb-c1)" },
      { label: "Laporan KP",     count: cKp,  color: "var(--cb-c3)" },
      { label: "Skripsi TI",     count: cSkr, color: "var(--cb-c5)" },
      { label: "Buku Rusak",     count: cRsk, color: "var(--cb-c4)" }
    ].filter(function (p) { return p.count > 0; });

    var circ = 2 * Math.PI * 56;
    var offset = 0;
    var donutSvgParts = donutParts.map(function (p) {
      var len = totalKol === 0 ? 0 : (p.count / totalKol) * circ;
      var seg = '<circle class="cb-donut-seg" cx="76" cy="76" r="56" fill="none" stroke="' + p.color + '" stroke-width="20" stroke-dasharray="' + len.toFixed(2) + " " + circ.toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '"><title>' + p.label + ": " + p.count + '</title></circle>';
      offset += len;
      return seg;
    }).join("");

    var legendHtml = [
      { label: "Buku Literatur", count: cLit, color: "var(--cb-c1)" },
      { label: "Laporan KP",     count: cKp,  color: "var(--cb-c3)" },
      { label: "Skripsi TI",     count: cSkr, color: "var(--cb-c5)" },
      { label: "Buku Rusak",     count: cRsk, color: "var(--cb-c4)" }
    ].map(function (p) {
      var pct = totalKol === 0 ? 0 : Math.round((p.count / totalKol) * 100);
      return '<div class="cb-lg-row"><i style="background:' + p.color + ';"></i><span>' + p.label + '</span><b>' + p.count + ' <small style="color:var(--cb-faint); font-weight:600;">(' + pct + '%)</small></b></div>';
    }).join("");

    host.innerHTML =
      '<div class="cb-chart-card cb-span-8">' +
        '<div class="cb-ch-head">' +
          '<div><h3>Tren Peminjaman 12 Bulan</h3><div class="cb-ch-sub">Distribusi sirkulasi berdasarkan tanggal transaksi Supabase</div></div>' +
          '<span class="cb-ch-pill">' + totalLoans12 + ' transaksi</span>' +
        '</div>' +
        '<div class="cb-bars-wrap">' +
          '<div class="cb-bars-grid"><i></i><i></i><i></i><i></i></div>' +
          (totalLoans12 > 0 ? '<div class="cb-bars-avg" style="bottom:calc(24px + ' + avgPct.toFixed(1) + '%);"><span>Rata-rata ' + avgCount.toFixed(1) + '/bln</span></div>' : '') +
          '<div class="cb-bars-cols">' + barColsHtml + '</div>' +
        '</div>' +
      '</div>' +

      '<div class="cb-chart-card cb-span-4">' +
        '<div class="cb-ch-head">' +
          '<div><h3>Rasio Sirkulasi Lancar</h3><div class="cb-ch-sub">Persentase non-terlambat</div></div>' +
        '</div>' +
        '<div class="cb-gauge-box">' +
          '<svg viewBox="0 0 200 112" aria-label="Rasio sirkulasi lancar ' + onTimePct + '%">' + ticksHtml + '</svg>' +
          '<div class="cb-gauge-read"><b>' + onTimePct + '%</b><span>Status Kesehatan</span></div>' +
        '</div>' +
        '<p class="cb-gauge-note">' + gaugeNote + '</p>' +
      '</div>' +

      '<div class="cb-chart-card cb-span-7">' +
        '<div class="cb-ch-head">' +
          '<div><h3>Aktivitas Ruang Baca &amp; Lab</h3><div class="cb-ch-sub">' + totalAct + ' catatan transaksi &amp; sesi lab terpetakan</div></div>' +
          '<div class="cb-heat-legend"><span>Rendah</span><i style="background:var(--cb-heat-0);"></i><i style="background:var(--cb-heat-1);"></i><i style="background:var(--cb-heat-2);"></i><i style="background:var(--cb-heat-3);"></i><i style="background:var(--cb-heat-4);"></i><span>Padat</span></div>' +
        '</div>' +
        '<div class="cb-heat-grid">' + heatHtml + '</div>' +
      '</div>' +

      '<div class="cb-chart-card cb-span-5">' +
        '<div class="cb-ch-head">' +
          '<div><h3>Komposisi Koleksi</h3><div class="cb-ch-sub">Proporsi kategori buku &amp; naskah</div></div>' +
        '</div>' +
        '<div class="cb-donut-wrap">' +
          '<div class="cb-donut-ring">' +
            '<svg viewBox="0 0 152 152">' +
              '<circle cx="76" cy="76" r="56" fill="none" stroke="var(--cb-well)" stroke-width="20" />' +
              donutSvgParts +
            '</svg>' +
            '<div class="cb-donut-mid"><b>' + totalKol + '</b><span>Total</span></div>' +
          '</div>' +
          '<div class="cb-donut-legend">' + legendHtml + '</div>' +
        '</div>' +
      '</div>';
  };

  /* ── 5. Slide-Over Detail Drawer Stepper Updater ───────────────────── */
  window.updateDetailDrawerStepper = function (status) {
    var el = document.getElementById("mdl-stepper");
    if (!el) return;
    var st = String(status || "").toLowerCase();
    var isDone = st === "dikembalikan" || st === "selesai";
    var isLate = st === "terlambat";

    el.innerHTML =
      '<li class="cb-step done"><span class="cb-step-n">✓</span><span class="cb-step-l">Dicatat</span></li>' +
      '<li class="cb-step ' + (isLate ? "warn cur" : (isDone ? "done" : "done cur")) + '"><span class="cb-step-n">' + (isLate ? "!" : (isDone ? "✓" : "2")) + '</span><span class="cb-step-l">' + (isLate ? "Terlambat" : "Berjalan") + '</span></li>' +
      '<li class="cb-step ' + (isDone ? "done cur" : "") + '"><span class="cb-step-n">' + (isDone ? "✓" : "3") + '</span><span class="cb-step-l">Dikembalikan</span></li>';
  };

  /* ── Init on Load ──────────────────────────────────────────────────── */
  window.initPalette();
  window.updateThemeIcons(document.documentElement.getAttribute("data-theme") || "light");
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", window.initLookoutLogin);
  } else {
    window.initLookoutLogin();
  }
})();
