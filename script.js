(() => {
  const S = window.SITE;
  const $ = (s) => document.querySelector(s);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const pad = (n) => String(n).padStart(2, "0");
  const numFmt = new Intl.NumberFormat("tr-TR");
  const romans = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

  /* ---------- Metinleri yerleştir ---------- */
  $("#gateDate").textContent = S.giris.tarih;
  $("#gateHi").textContent = S.giris.hitap;
  $("#gateLine").textContent = S.giris.altYazi;
  $("#openBtn").textContent = S.giris.buton;
  $("#gateHint").textContent = S.giris.ipucu;

  $("#footBrand").textContent = S.marka;
  $("#heroName").setAttribute("aria-label", S.heroBaslik);
  document.querySelectorAll("#heroName span").forEach((el) => (el.textContent = S.heroBaslik));
  $("#heroLead").textContent = S.heroAlt;
  document.title = S.heroBaslik + " ♡";

  /* ---------- Ses: 2 parçalı crossfade müzik + yumuşak tınılar ---------- */
  const audioMain = $("#audioMain");
  const audioFinal = $("#audioFinal");
  const soundBtn = $("#soundBtn");
  let soundEnabled = true;
  let activeTrack = audioMain;
  let trackReady = false;
  let sfxCtx = null;

  function ensureSfx() {
    if (!sfxCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) sfxCtx = new AC();
    }
    if (sfxCtx && sfxCtx.state === "suspended") sfxCtx.resume().catch(() => {});
    return sfxCtx;
  }

  function chime(freqs, stepMs = 85, peak = 0.04) {
    if (!soundEnabled || reduce) return;
    const c = ensureSfx();
    if (!c) return;
    const now = c.currentTime;
    freqs.forEach((f, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      const t0 = now + (i * stepMs) / 1000;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.9);
    });
  }

  const fadeIds = new WeakMap();
  function fadeVolume(el, to, durMs = 1500, pauseAfter = false) {
    const token = (fadeIds.get(el) || 0) + 1;
    fadeIds.set(el, token);
    const from = el.volume;
    const t0 = performance.now();
    (function step(now) {
      if (fadeIds.get(el) !== token) return;
      const p = Math.min((now - t0) / durMs, 1);
      // Kulağa doğal gelen yumuşak eğri (fade-out için hızlı değil süzülen sönüş)
      const curved = to < from ? 1 - Math.pow(1 - p, 2.2) : p * p * (3 - 2 * p);
      el.volume = Math.max(0, Math.min(1, from + (to - from) * curved));
      if (p < 1) requestAnimationFrame(step);
      else if (pauseAfter) el.pause();
    })(t0);
  }

  function syncSoundUi() {
    const playing = soundEnabled && (trackReady ? !activeTrack.paused : true);
    soundBtn.classList.toggle("playing", playing);
    soundBtn.classList.toggle("muted-state", !soundEnabled);
    soundBtn.setAttribute("aria-pressed", String(soundEnabled));
  }

  function startAudio() {
    soundBtn.hidden = false;
    syncSoundUi();
    const firstSrc = S.muzikIlk || S.muzik;
    if (firstSrc) {
      audioMain.src = firstSrc;
      audioMain.volume = 0.005;
      audioMain.play().then(() => {
        trackReady = true;
        fadeVolume(audioMain, 0.28, 1600);
        syncSoundUi();
      }).catch(() => {});
    }
    if (S.muzikFinal) {
      audioFinal.src = S.muzikFinal;
      audioFinal.muted = true;
      audioFinal.play().then(() => {
        audioFinal.pause();
        audioFinal.currentTime = 0;
        audioFinal.muted = false;
      }).catch(() => {
        audioFinal.muted = false;
      });
    }
  }

  let crossfadeTimer = null;
  function switchToFinalMusic() {
    clearTimeout(crossfadeTimer);
    // 1. şarkı kesilmeden 2.2 saniyede süzülerek söner
    if (!audioMain.paused) {
      fadeVolume(audioMain, 0, 2200, true);
    }
    if (!S.muzikFinal) return;
    activeTrack = audioFinal;
    if (!audioFinal.src) audioFinal.src = S.muzikFinal;
    audioFinal.pause();
    audioFinal.currentTime = 0;
    audioFinal.volume = 0.005;
    if (soundEnabled) {
      // 1. şarkı azalmaya başlarken 2. şarkı yumuşakça üzerine yükselir
      crossfadeTimer = setTimeout(() => {
        if (!soundEnabled) return;
        audioFinal.play().then(() => {
          trackReady = true;
          fadeVolume(audioFinal, 0.50, 2200);
          syncSoundUi();
        }).catch(() => {});
      }, 450);
    }
  }

  audioMain.addEventListener("playing", () => { trackReady = true; syncSoundUi(); });
  audioMain.addEventListener("pause", syncSoundUi);
  audioFinal.addEventListener("playing", () => { trackReady = true; syncSoundUi(); });
  audioFinal.addEventListener("pause", syncSoundUi);

  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    clearTimeout(crossfadeTimer);
    fadeIds.set(audioMain, (fadeIds.get(audioMain) || 0) + 1);
    fadeIds.set(audioFinal, (fadeIds.get(audioFinal) || 0) + 1);
    if (soundEnabled) {
      if (activeTrack.src) {
        const targetVol = activeTrack === audioFinal ? 0.50 : 0.28;
        if (activeTrack.volume < 0.04) activeTrack.volume = 0.02;
        activeTrack.play().then(() => {
          fadeVolume(activeTrack, targetVol, 450);
          syncSoundUi();
        }).catch(() => {});
      } else {
        chime([523.25, 659.25], 60, 0.03);
      }
    } else {
      audioMain.pause();
      audioFinal.pause();
    }
    syncSoundUi();
  });

  /* ---------- Hero etkileşimli yıldız gökyüzü (30fps, DPR 1, boşta sıfır CPU) ---------- */
  let heroVisible = true;
  let stageOpen = false;
  let skyRaf = null;
  let kickSky = () => {};
  new IntersectionObserver(([en]) => {
    heroVisible = en.isIntersecting;
    if (heroVisible) kickSky();
  }).observe($("#hero"));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) kickSky();
  });

  const amb = $("#ambient");
  if (amb && !reduce) {
    const actx = amb.getContext("2d");
    let stars = [], trail = [], shooting = null, nextShoot = 2200, lastAmb = 0;
    const pointer = { x: -999, y: -999, active: false };

    function resizeAmb() {
      const w = amb.clientWidth, h = amb.clientHeight;
      amb.width = w;
      amb.height = h;

      const count = w < 600 ? 36 : 56;
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.45 + 0.45,
        vy: -Math.random() * 0.2 - 0.04,
        phase: Math.random() * 6.28,
        speed: Math.random() * 1.4 + 0.8,
        rgb: Math.random() < 0.56 ? "245, 199, 142" : (Math.random() < 0.72 ? "242, 156, 180" : "250, 244, 236"),
      }));
    }
    resizeAmb();
    addEventListener("resize", resizeAmb);

    const heroEl = $("#hero");
    const orbGold = $(".orb-gold"), orbRose = $(".orb-rose");
    let lastTrail = 0;

    heroEl.addEventListener("pointermove", (e) => {
      if (stageOpen) return;
      const r = heroEl.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      pointer.x = x; pointer.y = y; pointer.active = true;

      if (finePointer) {
        const dx = (e.clientX / innerWidth - 0.5) * 18;
        const dy = (e.clientY / innerHeight - 0.5) * 14;
        orbGold.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        orbRose.style.transform = `translate3d(${(-dx * 0.8).toFixed(1)}px, ${(-dy * 0.8).toFixed(1)}px, 0)`;
      }

      const now = performance.now();
      if (now - lastTrail > 36 && trail.length < 24) {
        lastTrail = now;
        trail.push({
          x, y,
          vx: (Math.random() - 0.5) * 0.8,
          vy: (Math.random() - 0.5) * 0.8 - 0.3,
          r: Math.random() * 2 + 0.8,
          life: 0,
          max: 24,
          rgb: Math.random() < 0.55 ? "251, 224, 188" : "242, 156, 180",
        });
      }
    }, { passive: true });

    heroEl.addEventListener("pointerleave", () => { pointer.active = false; });

    function drawSky(now) {
      skyRaf = null;
      if (!heroVisible || stageOpen || document.hidden) return;
      if (now - lastAmb >= 32) {
        lastAmb = now;
        const w = amb.width, h = amb.height;
        actx.clearRect(0, 0, w, h);
        const t = now / 1000;

        for (const st of stars) {
          st.y += st.vy;
          if (st.y < -8) st.y = h + 8;
          const a = 0.16 + 0.58 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
          actx.fillStyle = `rgba(${st.rgb}, ${a.toFixed(2)})`;
          actx.beginPath();
          actx.arc(st.x, st.y, st.r, 0, 6.283);
          actx.fill();

          if (pointer.active) {
            const dx = st.x - pointer.x, dy = st.y - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 12100) {
              const dist = Math.sqrt(d2);
              actx.strokeStyle = `rgba(245, 199, 142, ${((1 - dist / 110) * 0.22).toFixed(2)})`;
              actx.lineWidth = 0.8;
              actx.beginPath();
              actx.moveTo(st.x, st.y);
              actx.lineTo(pointer.x, pointer.y);
              actx.stroke();
            }
          }
        }

        if (trail.length) {
          trail = trail.filter((pt) => pt.life < pt.max);
          for (const pt of trail) {
            pt.x += pt.vx; pt.y += pt.vy; pt.life++;
            const alpha = (1 - pt.life / pt.max) * 0.82;
            actx.fillStyle = `rgba(${pt.rgb}, ${alpha.toFixed(2)})`;
            actx.beginPath();
            actx.arc(pt.x, pt.y, pt.r * (1 - pt.life / pt.max * 0.4), 0, 6.283);
            actx.fill();
          }
        }

        if (!shooting && now > nextShoot) {
          shooting = {
            x: w * (0.14 + Math.random() * 0.65),
            y: h * (0.08 + Math.random() * 0.26),
            vx: 9.5 + Math.random() * 3.5,
            vy: 3.8 + Math.random() * 1.8,
            life: 0, max: 20,
          };
          nextShoot = now + 5400 + Math.random() * 4800;
        }
        if (shooting) {
          shooting.x += shooting.vx;
          shooting.y += shooting.vy;
          shooting.life++;
          const alpha = Math.sin((shooting.life / shooting.max) * Math.PI) * 0.75;
          actx.strokeStyle = `rgba(251, 224, 188, ${alpha.toFixed(2)})`;
          actx.lineWidth = 1.5;
          actx.beginPath();
          actx.moveTo(shooting.x, shooting.y);
          actx.lineTo(shooting.x - shooting.vx * 6.5, shooting.y - shooting.vy * 6.5);
          actx.stroke();
          if (shooting.life >= shooting.max) shooting = null;
        }
      }
      skyRaf = requestAnimationFrame(drawSky);
    }
    kickSky = () => {
      if (skyRaf === null && heroVisible && !stageOpen && !document.hidden) {
        skyRaf = requestAnimationFrame(drawSky);
      }
    };
    kickSky();
  }

  /* ---------- Masaüstü kart ışığı yardımcısı ---------- */
  function bindGlow(root = document) {
    if (!finePointer || reduce) return;
    root.querySelectorAll(".glow-card").forEach((card) => {
      if (card.dataset.glowBound) return;
      card.dataset.glowBound = "1";
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", (e.clientX - r.left).toFixed(0) + "px");
        card.style.setProperty("--my", (e.clientY - r.top).toFixed(0) + "px");
      });
    });
  }
  bindGlow();

  /* ---------- Kapı: çift katmanlı dalga geçişi ---------- */
  const pourPath = $("#pourPath"), pourBack = $("#pourBack");
  const drops = [[9, 10], [26, 20], [44, 9], [60, 23], [77, 12], [92, 16]];
  const edge = (x, level, t, phase = 0) => {
    let y = level + 1.4 * Math.sin(x * 0.12 + t * 3.8 + phase);
    for (const [cx, h] of drops) y += h * Math.exp(-((x - cx) ** 2) / 24);
    return y;
  };
  function drawWave(el, top, bottom, t, phase) {
    let d = "";
    for (let x = 0; x <= 100; x += 2) d += (x ? "L" : "M") + x + "," + (top === null ? -40 : edge(x, top, t, phase)) + " ";
    for (let x = 100; x >= 0; x -= 2) d += "L" + x + "," + edge(x, bottom, t + 1, phase) + " ";
    el.setAttribute("d", d + "Z");
  }
  const ease = (p) => 1 - Math.pow(1 - p, 3);
  const easeIn = (p) => p * p * p;

  function openGate() {
    startAudio();
    chime([392, 493.88, 587.33, 783.99], 95, 0.045);
    if (reduce) { finishGate(); return; }
    const t0 = performance.now();
    const fill = 900, drain = 1020;
    let swapped = false;
    (function frame(now) {
      const e = now - t0, t = e / 1000;
      if (e < fill) {
        const p = e / fill;
        drawWave(pourBack, null, -22 + 165 * easeIn(Math.min(p * 1.08, 1)), t, 1.4);
        drawWave(pourPath, null, -30 + 162 * easeIn(p), t, 0);
      } else if (e < fill + drain) {
        if (!swapped) { swapped = true; finishGate(); }
        const p = (e - fill) / drain;
        drawWave(pourBack, -38 + 170 * ease(Math.max(p - 0.08, 0) / 0.92), 140, t, 1.4);
        drawWave(pourPath, -30 + 162 * ease(p), 140, t, 0);
      } else {
        $("#pour").remove();
        return;
      }
      requestAnimationFrame(frame);
    })(t0);
  }
  function finishGate() {
    $("#gate").classList.add("gone");
    document.body.classList.remove("locked");
    document.body.classList.add("entered");
    setTimeout(() => $("#gate").remove(), 650);
    riseName();
    // Tam ekran galeriyi kullanıcı aşağı inmeden sessizce hazırla (açılışta 0ms gecikme!)
    setTimeout(() => { if (typeof ensureLbDeck === "function") ensureLbDeck(); }, 700);
  }
  $("#openBtn").addEventListener("click", openGate, { once: true });

  /* ---------- İsim şampanya-gül dalgasıyla dolar ---------- */
  const nameFill = $(".name-fill");
  function setLevel(level, t) {
    const pts = [];
    for (let x = 0; x <= 100; x += 5) pts.push(`${x}% ${(level * 100 + 2 * Math.sin(x * 0.12 + t * 2.2)).toFixed(2)}%`);
    nameFill.style.clipPath = `polygon(${pts.join(",")}, 100% 100%, 0% 100%)`;
  }
  function riseName() {
    if (reduce) { nameFill.style.clipPath = "none"; return; }
    const t0 = performance.now() + 320, dur = 2100;
    (function frame(now) {
      const p = Math.min(Math.max((now - t0) / dur, 0), 1);
      const level = 1.05 - 1.13 * ease(p);
      if (heroVisible || p < 1) setLevel(level, now / 1000);
      if (p < 1) requestAnimationFrame(frame);
      else nameFill.style.clipPath = "none";
    })(performance.now());
  }

  /* ---------- Sayaçlar, dünyadaki gün & gece notu ---------- */
  const bday = new Date(S.dogumGunu);
  const bdayEnd = new Date(bday.getTime() + 24 * 3600 * 1000);
  const birthDate = new Date(S.dogumTarihi);
  const prevBday = new Date(bday.getFullYear() - 1, bday.getMonth(), bday.getDate());
  const since = new Date(S.sevgiliOlduk);
  let wasBefore = Date.now() < bday;
  let bizCounted = reduce;
  let lastAliveDays = 1;
  let lastYearProg = 0;

  function tickAll() {
    const now = Date.now();
    // Hero geri sayım
    const sub = $("#heroSub");
    if (now < bday) {
      const s = Math.floor((bday - now) / 1000);
      const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
      sub.innerHTML = `<strong>${d ? d + " gün " : ""}${h} saat ${pad(m)} dk ${pad(sec)} sn</strong> sonra ${S.yeniYas} oluyosun bebegimmm`;
    } else {
      sub.innerHTML = now < bdayEnd
        ? `Bugün <strong>${S.yeniYas}</strong> yaşına giriyosun hayatımmm`
        : `<strong>${S.yeniYas}</strong> yaşın kutlu olsun bebegimmm`;
      if (wasBefore) { wasBefore = false; confetti(); }
    }

    // Birlikte geçen süre
    const ts = Math.max(0, Math.floor((now - since) / 1000));
    $("#cDay").textContent = numFmt.format(Math.floor(ts / 86400));
    $("#cHour").textContent = pad(Math.floor((ts % 86400) / 3600));
    $("#cMin").textContent = pad(Math.floor((ts % 3600) / 60));
    $("#cSec").textContent = pad(ts % 60);

    // Dünyadaki gün & yıl ilerlemesi
    lastAliveDays = Math.max(1, Math.floor((now - birthDate) / 86400000));
    lastYearProg = Math.min(Math.max((now - prevBday) / (bday - prevBday), 0), 1);
    if (bizCounted) {
      $("#worldDays").textContent = numFmt.format(lastAliveDays);
      $("#yearProgress").style.transform = `scaleX(${lastYearProg.toFixed(4)})`;
    }
    $("#yearProgressLabel").textContent = lastYearProg >= 1
      ? `${S.yeniYas}. yaşın kutlu olsun hayatımmm ♡`
      : `${S.yeniYas}. yaşına %${Math.min(99.9, lastYearProg * 100).toFixed(1)} yaklaştık`;
  }
  tickAll();
  setInterval(tickAll, 1000);

  // Wrapped tarzı sayaç yükselişi (#biz ekrana ilk girdiğinde 0 -> 5.478)
  if (!reduce) {
    const bizObs = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting || bizCounted) return;
      bizCounted = true;
      bizObs.disconnect();
      const targetDays = lastAliveDays;
      const targetProg = lastYearProg;
      const t0 = performance.now(), dur = 1150;
      (function animStat(now) {
        const p = Math.min((now - t0) / dur, 1);
        const e = 1 - Math.pow(1 - p, 3);
        $("#worldDays").textContent = numFmt.format(Math.round(targetDays * e));
        $("#yearProgress").style.transform = `scaleX(${(targetProg * e).toFixed(4)})`;
        if (p < 1) requestAnimationFrame(animStat);
      })(t0);
    }, { threshold: 0.35 });
    bizObs.observe($("#biz"));
  }

  /* ---------- Zaman çizelgesi (bölüm kartları + GPU scroll) ---------- */
  const tlList = $("#timeline");
  S.anilar.forEach((a, idx) => {
    const li = document.createElement("li");
    li.innerHTML = `<div class="tl-card"><div class="tl-head"><p class="tl-date"></p><span class="tl-num" aria-hidden="true"></span></div><h3 class="tl-title"></h3><p class="tl-text"></p></div>`;
    li.querySelector(".tl-date").textContent = a.tarih;
    li.querySelector(".tl-num").textContent = romans[idx] || String(idx + 1);
    li.querySelector(".tl-title").textContent = a.baslik;
    li.querySelector(".tl-text").textContent = a.metin;
    tlList.appendChild(li);
  });

  const tl = $("#tl"), dripFill = $("#dripFill"), dripBead = $("#dripBead"), progressBar = $("#progressBar");
  const items = [...tlList.children];
  let scrollQueued = false;

  function updateScroll() {
    scrollQueued = false;
    const vh = innerHeight, mark = vh * 0.65;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    const pageProg = Math.min(Math.max(scrollY / maxScroll, 0), 1);
    const tlRect = tl.getBoundingClientRect();
    const itemTops = items.map((li) => li.getBoundingClientRect().top);

    progressBar.style.transform = `scaleX(${pageProg.toFixed(4)})`;
    const tlProg = Math.min(Math.max((mark - tlRect.top) / Math.max(tlRect.height, 1), 0), 1);
    dripFill.style.transform = `scaleY(${tlProg.toFixed(4)})`;
    dripBead.style.transform = `translateY(${(tlProg * tlRect.height).toFixed(1)}px)`;
    items.forEach((li, i) => li.classList.toggle("lit", itemTops[i] + 18 < mark));
  }
  function onScroll() {
    if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(updateScroll); }
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  updateScroll();

  /* ---------- Premium 3D Saydam Anı Galerisi (sayfa içi + tam ekran, 26 sonrası final kartı) ---------- */
  const albumShell = $("#albumShell");
  const lightbox = $("#lightbox"), lbViewport = $("#lbViewport"), lbTrack = $("#lbTrack");
  const lbStrip = $("#lbStrip"), lightboxCaption = $("#lightboxCaption");
  const lightboxCounter = $("#lightboxCounter"), lightboxClose = $("#lightboxClose");
  const lightboxPrev = $("#lightboxPrev"), lightboxNext = $("#lightboxNext");
  const photos = Array.isArray(S.fotolar) ? S.fotolar : [];
  const TOTAL_SLIDES = photos.length ? photos.length + 1 : 0; // Son slayt: "Daha nicesine bebegimmmm"

  function makeEndCard(onRestart, onContinue) {
    const wrap = document.createElement("div");
    wrap.className = "cf-end-card";
    wrap.innerHTML = `
      <div class="cf-end-icon" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 20.8l-1.4-1.28C5.5 14.9 2 11.75 2 8.1 2 5.2 4.3 3 7.2 3c1.66 0 3.26.78 4.3 2.02L12 5.6l.5-.58C13.54 3.78 15.14 3 16.8 3 19.7 3 22 5.2 22 8.1c0 3.65-3.5 6.8-8.6 11.42L12 20.8z"/>
        </svg>
      </div>
      <p class="cf-end-title">Daha nicesine bebegimmmm ♡</p>
      <p class="cf-end-sub">${photos.length} kare sadece başlangıç…</p>
      <div class="cf-end-actions">
        ${onContinue ? `<button type="button" class="btn btn-primary btn-sm cf-cont-btn">Devam et ↓</button>` : ""}
        <button type="button" class="btn btn-ghost btn-sm cf-end-btn">Başa dön</button>
      </div>
    `;
    wrap.querySelector(".cf-end-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      onRestart();
    });
    const contBtn = wrap.querySelector(".cf-cont-btn");
    if (contBtn && onContinue) {
      contBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        onContinue();
      });
    }
    return wrap;
  }

  // Ortak 3D Coverflow motoru (hem sayfa içi albüm hem tam ekran dialog için)
  function createCoverflow(opts) {
    const {
      viewport, track, strip, prevBtn, nextBtn, counterEl, capEl, barFillEl,
      slideClass, dotClass, stepRatio, maxStepPx, onCenterClick, onContinue, onChange, onInteract
    } = opts;
    let idx = 0;
    let slides = [];
    let dots = [];
    let dragging = false, didDrag = false, startX = 0, deltaX = 0;

    for (let i = 0; i < TOTAL_SLIDES; i++) {
      const isEnd = i === photos.length;
      const el = document.createElement("div");
      el.className = slideClass + (isEnd ? " cf-end" : "");
      if (isEnd) {
        el.appendChild(makeEndCard(() => go(0), onContinue));
      } else {
        const f = photos[i];
        const img = document.createElement("img");
        img.src = f.src;
        img.alt = f.not || `Fotoğraf ${i + 1}`;
        img.loading = i < 4 ? "eager" : "lazy";
        img.decoding = "async";
        if (i === 0) img.fetchPriority = "high";
        img.draggable = false;
        el.appendChild(img);
      }
      el.addEventListener("click", () => {
        if (didDrag) return;
        const diff = i - idx;
        if (diff === -1 || diff === 1) go(i);
        else if (diff === 0 && !isEnd && onCenterClick) onCenterClick(i, el);
      });
      track.appendChild(el);
      slides.push(el);

      if (strip) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = dotClass;
        b.setAttribute("role", "tab");
        b.setAttribute("aria-label", isEnd ? "Daha nicesine" : `Fotoğraf ${i + 1}`);
        b.setAttribute("aria-selected", "false");
        if (isEnd) {
          b.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.4l-1.35-1.23C5.6 14.58 2.5 11.77 2.5 8.35 2.5 5.6 4.65 3.5 7.4 3.5c1.56 0 3.06.73 4.05 1.88L12 6.02l.55-.64C13.54 4.23 15.04 3.5 16.6 3.5c2.75 0 4.9 2.1 4.9 4.85 0 3.42-3.1 6.23-8.15 10.82L12 20.4z"/></svg>`;
        } else {
          const img = document.createElement("img");
          img.src = photos[i].src;
          img.alt = "";
          img.loading = "lazy";
          b.appendChild(img);
        }
        b.addEventListener("click", () => { if (onInteract) onInteract(); go(i); });
        strip.appendChild(b);
        dots.push(b);
      }
    }

    function layout(dragPx = 0) {
      const vw = viewport.clientWidth || innerWidth;
      const stepPx = Math.min(vw * stepRatio, maxStepPx);
      const dragFrac = dragPx / Math.max(stepPx, 1);

      slides.forEach((el, i) => {
        const baseOff = i - idx;
        const off = baseOff + dragFrac;
        const absOff = Math.abs(off);

        if (Math.abs(baseOff) > 2) {
          el.dataset.pos = "hidden";
          el.style.opacity = "0";
          el.style.transform = `translate3d(${baseOff > 0 ? 180 : -180}%, 0, -240px) scale(0.7)`;
          return;
        }
        const xPx = off * stepPx;
        const zPx = -Math.min(absOff, 2) * 140;
        const sc = Math.max(0.74, 1 - absOff * 0.2);
        const rotY = Math.max(-24, Math.min(24, -off * 18));
        const op = absOff > 1.6 ? 0 : Math.max(0, 1 - absOff * 0.6);

        el.dataset.pos = baseOff === 0 ? "center" : (Math.abs(baseOff) === 1 ? "side" : "hidden");
        el.style.opacity = op.toFixed(3);
        el.style.transform = `translate3d(${xPx.toFixed(1)}px, 0, ${zPx.toFixed(1)}px) scale(${sc.toFixed(3)}) rotateY(${rotY.toFixed(1)}deg)`;
      });
    }

    function go(nextIdx, silentScroll = false) {
      idx = Math.max(0, Math.min(TOTAL_SLIDES - 1, nextIdx));
      const isEnd = idx === photos.length;
      if (counterEl) counterEl.textContent = isEnd ? "Son ♡" : `${pad(idx + 1)} / ${photos.length}`;
      if (capEl) capEl.textContent = isEnd ? "İyi ki benimlesin ♡" : (photos[idx].not || `#${pad(idx + 1)} ♡`);
      if (barFillEl) barFillEl.style.transform = `scaleX(${((idx + 1) / TOTAL_SLIDES).toFixed(4)})`;
      if (prevBtn) prevBtn.disabled = idx === 0;
      if (nextBtn) nextBtn.disabled = idx === TOTAL_SLIDES - 1;
      // Komşu kareleri önceden hazırla (kaydırırken boş kare yanıp sönmesin)
      for (let k = Math.max(0, idx - 1); k <= Math.min(photos.length - 1, idx + 2); k++) {
        const nearImg = slides[k] && slides[k].querySelector("img");
        if (nearImg && nearImg.loading === "lazy") nearImg.loading = "eager";
      }
      layout(0);

      dots.forEach((d, i) => d.setAttribute("aria-selected", String(i === idx)));
      if (!silentScroll && dots[idx]) {
        dots[idx].scrollIntoView({ behavior: reduce ? "auto" : "smooth", inline: "center", block: "nearest" });
      }
      if (isEnd) chime([523.25, 659.25, 783.99], 85, 0.032);
      if (onChange) onChange(idx);
    }

    // Spotify Wrapped tarzı deste açılma (fan-out) girişi
    function fanIn() {
      if (reduce) { layout(0); return; }
      viewport.classList.add("dragging");
      slides.forEach((el, i) => {
        const baseOff = i - idx;
        if (Math.abs(baseOff) > 2) return;
        el.style.opacity = baseOff === 0 ? "0.2" : "0";
        el.style.transform = baseOff === 0
          ? "translate3d(0px, 26px, -60px) scale(0.91)"
          : "translate3d(0px, 16px, -180px) scale(0.76)";
      });
      void viewport.offsetWidth;
      requestAnimationFrame(() => {
        viewport.classList.remove("dragging");
        layout(0);
      });
    }

    viewport.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      dragging = true;
      didDrag = false;
      startX = e.clientX;
      deltaX = 0;
      viewport.classList.add("dragging");
      viewport.setPointerCapture(e.pointerId);
    });
    viewport.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      deltaX = e.clientX - startX;
      if (Math.abs(deltaX) > 8) didDrag = true;
      layout(deltaX);
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      viewport.classList.remove("dragging");
      if (Math.abs(deltaX) > 48) {
        if (onInteract) onInteract();
        go(idx + (deltaX < 0 ? 1 : -1));
      } else layout(0);
      deltaX = 0;
      setTimeout(() => (didDrag = false), 40);
    }
    viewport.addEventListener("pointerup", endDrag);
    viewport.addEventListener("pointercancel", endDrag);

    if (prevBtn) prevBtn.addEventListener("click", () => { if (onInteract) onInteract(); go(idx - 1); });
    if (nextBtn) nextBtn.addEventListener("click", () => { if (onInteract) onInteract(); go(idx + 1); });

    go(0, true);
    return { go, layout, fanIn, getIndex: () => idx };
  }

  // Tam ekran Spotify Wrapped dialog galerisi (0ms açılış + hikâye girişi + slayt modu)
  const lbStories = $("#lbStories"), lbAmbient = $("#lbAmbient");
  const lbAutoBtn = $("#lbAutoBtn"), lbAutoLabel = $("#lbAutoLabel");
  let lbDeck = null;
  let lbStorySegs = [];
  let lastTrigger = null;
  let wheelLock = 0;
  let lbClosing = false;
  let galleryAutoOpened = false;
  let introTimer = null;
  let introDoneTimer = null;
  let introActive = false;
  let autoPlayTimer = null;
  let isAutoPlaying = false;

  function syncStorySegments(curIdx) {
    lbStorySegs.forEach((seg, i) => {
      seg.classList.remove("done", "current");
      if (i < curIdx) seg.classList.add("done");
      else if (i === curIdx) {
        void seg.offsetWidth;
        seg.classList.add("current");
      }
    });
    if (lbAmbient) lbAmbient.dataset.mood = String(curIdx % 4);
  }

  function stopAutoStory() {
    isAutoPlaying = false;
    clearTimeout(autoPlayTimer);
    autoPlayTimer = null;
    lightbox.classList.remove("autoplaying");
    if (lbAutoBtn) lbAutoBtn.setAttribute("aria-pressed", "false");
    if (lbAutoLabel) lbAutoLabel.textContent = "Slayt";
  }

  function scheduleNextStory() {
    clearTimeout(autoPlayTimer);
    if (!isAutoPlaying || !lightbox.open || !lbDeck) return;
    const cur = lbDeck.getIndex();
    if (cur >= TOTAL_SLIDES - 1) { stopAutoStory(); return; }
    autoPlayTimer = setTimeout(() => {
      if (!isAutoPlaying || !lightbox.open || !lbDeck) return;
      lbDeck.go(lbDeck.getIndex() + 1);
      scheduleNextStory();
    }, 3200);
  }

  function startAutoStory() {
    if (!lbDeck || !lightbox.open) return;
    if (lbDeck.getIndex() >= TOTAL_SLIDES - 1) lbDeck.go(0);
    isAutoPlaying = true;
    lightbox.classList.add("autoplaying");
    lbAutoBtn.setAttribute("aria-pressed", "true");
    lbAutoLabel.textContent = "Duraklat";
    syncStorySegments(lbDeck.getIndex());
    scheduleNextStory();
  }

  if (lbAutoBtn) {
    lbAutoBtn.addEventListener("click", () => {
      if (isAutoPlaying) stopAutoStory();
      else startAutoStory();
    });
  }

  function ensureLbDeck() {
    if (lbDeck || !photos.length) return;
    if (lbStories && !lbStorySegs.length) {
      lbStories.replaceChildren();
      for (let i = 0; i < TOTAL_SLIDES; i++) {
        const seg = document.createElement("span");
        seg.className = "lb-seg";
        seg.innerHTML = "<i></i>";
        lbStories.appendChild(seg);
        lbStorySegs.push(seg);
      }
    }
    lbDeck = createCoverflow({
      viewport: lbViewport,
      track: lbTrack,
      strip: lbStrip,
      prevBtn: lightboxPrev,
      nextBtn: lightboxNext,
      counterEl: lightboxCounter,
      capEl: lightboxCaption,
      barFillEl: $("#lbBarFill"),
      slideClass: "lb-slide",
      dotClass: "lb-dot",
      stepRatio: 0.72,
      maxStepPx: 500,
      onContinue: () => closeLightbox(true),
      onChange: (i) => {
        syncStorySegments(i);
        if (i >= TOTAL_SLIDES - 1) stopAutoStory();
      },
      onInteract: () => stopAutoStory(),
    });
  }

  function finishWrappedIntro() {
    if (!introActive) return;
    introActive = false;
    clearTimeout(introTimer);
    clearTimeout(introDoneTimer);
    lightbox.classList.remove("intro-active");
    lightbox.classList.add("intro-out");
    lightbox.classList.add("deck-ready");
    if (lbDeck) lbDeck.fanIn();
    introDoneTimer = setTimeout(() => lightbox.classList.remove("intro-out"), 480);
  }

  function openLightbox(startIdx, trigger = null, withWrappedIntro = false) {
    if (!photos.length || lightbox.open) return;
    galleryAutoOpened = true;
    lbClosing = false;
    lastTrigger = trigger;
    ensureLbDeck();
    stopAutoStory();
    clearTimeout(introTimer);
    clearTimeout(introDoneTimer);

    const daysTogether = Math.max(1, Math.floor((Date.now() - since) / 86400000));
    const kicker = $("#lbWrappedKicker");
    if (kicker) kicker.textContent = `${numFmt.format(daysTogether)} GÜNDE`;

    lightbox.classList.remove("shown", "closing", "intro-active", "intro-out", "deck-ready");
    lightbox.showModal();
    $("#lbShell").focus({ preventScroll: true });
    lbDeck.go(startIdx, true);
    void lightbox.offsetWidth;

    const doIntro = withWrappedIntro && !reduce;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!lightbox.open || lbClosing) return;
      lightbox.classList.add("shown");
      if (doIntro) {
        introActive = true;
        lightbox.classList.add("intro-active");
        introTimer = setTimeout(finishWrappedIntro, 1350);
      } else {
        introActive = false;
        lightbox.classList.add("deck-ready");
        lbDeck.fanIn();
      }
    }));
  }

  function closeLightbox(scrollNext = false) {
    if (!lightbox.open || lbClosing) return;
    lbClosing = true;
    introActive = false;
    clearTimeout(introTimer);
    clearTimeout(introDoneTimer);
    stopAutoStory();
    lightbox.classList.remove("shown", "intro-active", "intro-out", "deck-ready");
    lightbox.classList.add("closing");
    setTimeout(() => {
      if (lightbox.open) lightbox.close();
      lightbox.classList.remove("closing");
      lbClosing = false;
      if (scrollNext) {
        $("#kavanoz").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      }
    }, reduce ? 30 : 340);
  }

  lightbox.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeLightbox(false);
  });

  lightbox.addEventListener("wheel", (e) => {
    if (!lbDeck) return;
    e.preventDefault();
    if (introActive) { finishWrappedIntro(); return; }
    const now = performance.now();
    if (now - wheelLock < 280) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) > 14) {
      wheelLock = now;
      stopAutoStory();
      lbDeck.go(lbDeck.getIndex() + (delta > 0 ? 1 : -1));
    }
  }, { passive: false });

  lightboxClose.addEventListener("click", () => closeLightbox(false));
  lightbox.addEventListener("click", (e) => {
    if (introActive) { finishWrappedIntro(); return; }
    if (e.target === lightbox || e.target === lbViewport || e.target === lbTrack) closeLightbox(false);
  });
  lightbox.addEventListener("close", () => {
    stopAutoStory();
    if (inlineDeck && lbDeck) inlineDeck.go(lbDeck.getIndex(), true);
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus({ preventScroll: true });
  });
  lightbox.addEventListener("keydown", (e) => {
    if (!lbDeck) return;
    if (introActive && ["ArrowLeft", "ArrowRight", " ", "Enter"].includes(e.key)) {
      e.preventDefault();
      finishWrappedIntro();
      return;
    }
    if (e.key === "ArrowLeft") { e.preventDefault(); stopAutoStory(); lbDeck.go(lbDeck.getIndex() - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); stopAutoStory(); lbDeck.go(lbDeck.getIndex() + 1); }
    else if (e.key === "Home") { e.preventDefault(); stopAutoStory(); lbDeck.go(0); }
    else if (e.key === "End") { e.preventDefault(); stopAutoStory(); lbDeck.go(TOTAL_SLIDES - 1); }
  });

  // Sayfa içi ana albüm (doğrudan 3D saydam galeri)
  let inlineDeck = null;
  if (!photos.length) {
    albumShell.innerHTML = `
      <div class="cf-stage">
        <div class="album-empty">
          <div class="album-emblem" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="16" rx="2"/>
              <circle cx="9" cy="10" r="1.6"/>
              <path d="M21 16l-5-5-8 8"/>
            </svg>
          </div>
          <p class="album-cover-meta">Nazlı &amp; Emir · 2026</p>
          <p class="album-cover-title">Bizim Anı Albümümüz</p>
          <p class="album-cover-note">En güzel karelerimizle burası dolucak bebegimmm ♡</p>
        </div>
      </div>
    `;
  } else {
    albumShell.innerHTML = `
      <div class="cf-stage">
        <div class="cf-top">
          <span class="cf-badge" id="cfCounter">01 / ${photos.length}</span>
          <span class="cf-hint">Kaydır, dokun veya ← → tuşlarıyla geç</span>
          <div class="cf-tools">
            <button type="button" class="cf-tool-btn" id="cfExpandBtn" aria-label="Tam ekran aç">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>
              </svg>
              <span>Tam ekran</span>
            </button>
          </div>
        </div>
        <div class="cf-viewport" id="cfViewport" tabindex="0" aria-label="Fotoğraf galerisi — sol ve sağ ok tuşlarıyla geç">
          <div class="cf-track" id="cfTrack"></div>
          <button type="button" class="cf-arrow cf-prev" id="cfPrev" aria-label="Önceki fotoğraf">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <button type="button" class="cf-arrow cf-next" id="cfNext" aria-label="Sonraki fotoğraf">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>
        <div class="cf-foot">
          <p class="cf-cap" id="cfCap"></p>
          <div class="cf-bar" aria-hidden="true"><div class="cf-bar-fill" id="cfBarFill"></div></div>
          <div class="cf-strip" id="cfStrip" role="tablist" aria-label="Fotoğraf şeridi"></div>
        </div>
      </div>
    `;

    const cfViewport = $("#cfViewport");
    inlineDeck = createCoverflow({
      viewport: cfViewport,
      track: $("#cfTrack"),
      strip: $("#cfStrip"),
      prevBtn: $("#cfPrev"),
      nextBtn: $("#cfNext"),
      counterEl: $("#cfCounter"),
      capEl: $("#cfCap"),
      barFillEl: $("#cfBarFill"),
      slideClass: "cf-slide",
      dotClass: "cf-dot",
      stepRatio: 0.62,
      maxStepPx: 390,
      onCenterClick: (i, el) => openLightbox(i, el),
    });

    $("#cfExpandBtn").addEventListener("click", (e) => openLightbox(inlineDeck.getIndex(), e.currentTarget));

    // Fotoğraf galerisi görüş alanına ilk kez girdiğinde smooth şekilde doğrudan tam ekrana geç
    if (!reduce) {
      let autoTimer = null;
      const albumObserver = new IntersectionObserver(([en]) => {
        if (galleryAutoOpened || !document.body.classList.contains("entered") || stageOpen || lightbox.open) return;
        if (en.isIntersecting && en.intersectionRatio >= 0.35) {
          clearTimeout(autoTimer);
          autoTimer = setTimeout(() => {
            if (galleryAutoOpened || stageOpen || lightbox.open) return;
            stopTour();
            openLightbox(inlineDeck.getIndex(), null, true);
            albumObserver.disconnect();
          }, 220);
        } else {
          clearTimeout(autoTimer);
        }
      }, { threshold: [0.35, 0.55] });
      albumObserver.observe(cfViewport);
    }
    cfViewport.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); inlineDeck.go(inlineDeck.getIndex() - 1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); inlineDeck.go(inlineDeck.getIndex() + 1); }
    });
  }

  addEventListener("resize", () => {
    if (inlineDeck) inlineDeck.layout(0);
    if (lightbox.open && lbDeck) lbDeck.layout(0);
  });

  /* ---------- Kavanoz (kıvılcım patlaması + localStorage) ---------- */
  const STORAGE_KEY = "nazlimmm_notes_v1";
  const jar = $("#jar"), jarBtn = $("#jarBtn"), note = $("#note"), jarCount = $("#jarCount");
  const jarLiquid = $("#jarLiquid"), jarSparks = $("#jarSparks");
  const openedNotes = $("#openedNotes"), openedCount = $("#openedCount"), openedList = $("#openedList");

  let openedIndices = [];
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(saved)) openedIndices = saved.filter((i) => Number.isInteger(i) && i >= 0 && i < S.sebepler.length);
  } catch {}
  function saveOpened() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(openedIndices)); } catch {} }

  function popSparks() {
    if (reduce) return;
    for (let i = 0; i < 8; i++) {
      const s = document.createElement("span");
      s.className = "jar-spark";
      const ang = -Math.PI * (0.18 + Math.random() * 0.64);
      const dist = 34 + Math.random() * 44;
      s.style.setProperty("--sx", (Math.cos(ang) * dist).toFixed(0) + "px");
      s.style.setProperty("--sy", (Math.sin(ang) * dist).toFixed(0) + "px");
      if (i % 2) s.style.background = "#f29cb4";
      jarSparks.appendChild(s);
      setTimeout(() => s.remove(), 820);
    }
  }

  function renderJarState() {
    const total = S.sebepler.length;
    const count = openedIndices.length;
    jarLiquid.style.transform = `translateY(${((count / Math.max(total, 1)) * 84).toFixed(1)}px)`;
    jarCount.textContent = `${count} / ${total} notu açtın`;
    jarBtn.textContent = count === 0 ? "Bi not çek" : (count >= total ? "Kavanozu doldur" : "Bi tane daha çek");
    if (count > 0) {
      openedNotes.hidden = false;
      openedCount.textContent = `(${count})`;
      openedList.replaceChildren(...openedIndices.map((idx) => {
        const li = document.createElement("li");
        li.textContent = S.sebepler[idx];
        return li;
      }));
    } else {
      openedNotes.hidden = true;
    }
  }
  renderJarState();

  function drawNote() {
    jar.classList.remove("shake"); void jar.offsetWidth; jar.classList.add("shake");
    popSparks();
    const remaining = S.sebepler.map((_, i) => i).filter((i) => !openedIndices.includes(i));
    if (!remaining.length) {
      openedIndices = [];
      saveOpened();
      chime([440, 554.37, 659.25], 65, 0.035);
      const card = document.createElement("div");
      card.className = "note-card";
      card.textContent = "Kavanoz yeniden doldu bebegimmm, sebepler bitmez ♡";
      note.replaceChildren(card);
      renderJarState();
      return;
    }
    chime([587.33, 783.99], 65, 0.038);
    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    openedIndices.push(pick);
    saveOpened();
    const card = document.createElement("div");
    card.className = "note-card";
    card.textContent = S.sebepler[pick];
    note.replaceChildren(card);
    renderJarState();
  }
  jar.addEventListener("click", drawNote);
  jarBtn.addEventListener("click", drawNote);

  /* ---------- Zarf & mektup (açılıp kapanabilir) ---------- */
  const env = $("#envelope"), letter = $("#letter"), envHint = $("#envHint");
  function buildLetter() {
    const nodes = [];
    if (S.mektupBaslik) {
      const t = document.createElement("p");
      t.className = "letter-title";
      t.textContent = S.mektupBaslik;
      nodes.push(t);
    }
    S.mektup.forEach((txt) => {
      const p = document.createElement("p");
      p.textContent = txt;
      nodes.push(p);
    });
    const foot = document.createElement("div");
    foot.className = "letter-foot";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "letter-close";
    closeBtn.textContent = "Zarfı kapat";
    closeBtn.addEventListener("click", closeEnvelope);
    const sign = document.createElement("p");
    sign.className = "sign";
    sign.textContent = S.imza;
    foot.append(closeBtn, sign);
    nodes.push(foot);
    letter.replaceChildren(...nodes);
  }
  function closeEnvelope() {
    letter.hidden = true;
    env.classList.remove("open");
    env.setAttribute("aria-expanded", "false");
    envHint.textContent = "Zarfı açmak için dokun askımmm.";
    env.focus();
  }
  env.addEventListener("click", () => {
    if (env.classList.contains("open")) { closeEnvelope(); return; }
    env.classList.add("open");
    env.setAttribute("aria-expanded", "true");
    envHint.textContent = "";
    chime([392, 493.88, 659.25], 80, 0.04);
    setTimeout(() => {
      if (!env.classList.contains("open")) return;
      buildLetter();
      letter.hidden = false;
      letter.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }, 580);
  });

  /* ---------- Pasta, rüzgâr fiziği & tekrar yakma ---------- */
  const cakeEl = $("#cake"), candlesEl = $("#candles"), cakeHalo = $("#cakeHalo");
  let litCount = S.yeniYas;
  let finished = false;

  function buildCandles() {
    candlesEl.replaceChildren();
    litCount = S.yeniYas;
    finished = false;
    updateCakeGlow();
    for (let i = 0; i < S.yeniYas; i++) {
      const c = document.createElement("button");
      c.type = "button";
      c.className = "candle";
      c.setAttribute("aria-label", `Mum ${i + 1} — söndürmek için dokun`);
      c.innerHTML = `<span class="flame" aria-hidden="true"></span>`;
      c.addEventListener("click", () => blowOut(c));
      candlesEl.appendChild(c);
    }
  }
  function updateCakeGlow() {
    cakeHalo.style.setProperty("--glow", (litCount / Math.max(S.yeniYas, 1)).toFixed(3));
  }
  function blowOut(c) {
    if (!c || c.classList.contains("out")) return;
    c.classList.add("out");
    c.disabled = true;
    litCount = Math.max(0, litCount - 1);
    updateCakeGlow();
    chime([329.63 + litCount * 14], 0, 0.018);
    const sm = document.createElement("span");
    sm.className = "smoke";
    sm.setAttribute("aria-hidden", "true");
    sm.style.setProperty("--sx", (10 + Math.random() * 16).toFixed(0) + "px");
    c.appendChild(sm);
    setTimeout(() => sm.remove(), 1500);
    if (!finished && litCount === 0) celebrate();
  }
  function blowRandom(n = 1) {
    const lit = [...candlesEl.querySelectorAll(".candle:not(.out)")];
    for (let i = 0; i < n && lit.length; i++) {
      blowOut(lit.splice(Math.floor(Math.random() * lit.length), 1)[0]);
    }
  }
  /* ---------- Pasta sonrası sürpriz sahnesi: Geçiş fısıltısı -> Yüzük -> Zambaklar ---------- */
  const stageEl = $("#finaleStage"), stageWhisper = $("#stageWhisper");
  const ringLayer = $("#ringLayer"), liliesLayer = $("#liliesLayer");
  const ringEngine = window.SCENES ? window.SCENES.createRing($("#ringCanvas")) : null;
  const liliesEngine = window.SCENES ? window.SCENES.createLilies($("#liliesCanvas")) : null;
  let seqTimers = [];

  function clearSeqTimers() {
    seqTimers.forEach(clearTimeout);
    seqTimers = [];
  }

  function playSurpriseSequence(restartMusic = false) {
    if (!ringEngine || !liliesEngine) return;
    clearSeqTimers();
    ringEngine.stop();
    liliesEngine.stop();
    stageOpen = true;
    if (restartMusic) switchToFinalMusic();

    ringLayer.classList.remove("active", "fading");
    liliesLayer.classList.remove("active", "fading");
    stageWhisper.classList.remove("show", "out");
    stageWhisper.textContent = "Sana küçük bi sözüm var bebegimmm ♡";

    stageEl.hidden = false;
    document.documentElement.classList.add("stage-open");
    void stageEl.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (stageOpen) {
        stageEl.classList.add("visible");
        stageEl.focus({ preventScroll: true });
      }
    }));

    // 2. şarkının 39. saniyesinde yumuşak kapanış: kalan süreyi yüzük & bukete %50 / %50 eşit böl
    const CUT_AT_MS = 39000;
    const SONG_FADE_MS = reduce ? 500 : 2200;
    // İlk çalışmada şarkı 450ms gecikmeyle başlayıp 1350ms'de sahne açıldığı için ofset 900ms
    const elapsedSongMs = restartMusic ? -450 : 900;
    const untilCutMs = Math.max(12000, CUT_AT_MS - elapsedSongMs);

    const whisperInMs = reduce ? 100 : 450;
    const whisperOutMs = reduce ? 1000 : 1900;
    const ringStartMs = reduce ? 1300 : 2400;
    const fadeMs = reduce ? 500 : 1500;
    const overlapMs = reduce ? 200 : 650;

    // 39. saniyedeki yumuşak çıkışa kadar olan görsel süreyi tam ikiye böl
    const showTotalMs = Math.max(10000, untilCutMs - ringStartMs);
    const halfMs = Math.round(showTotalMs / 2);

    seqTimers.push(setTimeout(() => {
      stageWhisper.classList.add("show");
    }, whisperInMs));

    seqTimers.push(setTimeout(() => { parts = []; }, 1250));

    // 1) İlk yarı (%50): Yüzük kutusu
    seqTimers.push(setTimeout(() => {
      stageWhisper.classList.remove("show");
      stageWhisper.classList.add("out");
    }, whisperOutMs));

    seqTimers.push(setTimeout(() => {
      stageWhisper.classList.remove("out");
      ringLayer.classList.add("active");
      ringEngine.start();
    }, ringStartMs));

    const ringEnd = ringStartMs + halfMs;
    seqTimers.push(setTimeout(() => {
      ringEngine.freeze();
      ringLayer.classList.remove("active");
      ringLayer.classList.add("fading");
    }, ringEnd));

    // 2) İkinci yarı (%50): Buket (39. saniyeye kadar)
    const liliesStart = ringEnd + overlapMs;
    seqTimers.push(setTimeout(() => {
      liliesLayer.classList.add("active");
      liliesEngine.start();
    }, liliesStart));

    seqTimers.push(setTimeout(() => {
      ringEngine.stop();
      ringLayer.classList.remove("fading");
    }, ringEnd + fadeMs + 80));

    // 39. saniyede hem 2. şarkı hem buket yumuşakça kısılarak kapanır
    seqTimers.push(setTimeout(() => {
      if (!audioFinal.paused) fadeVolume(audioFinal, 0, SONG_FADE_MS, true);
      liliesEngine.freeze();
      liliesLayer.classList.remove("active");
      liliesLayer.classList.add("fading");
    }, untilCutMs));

    seqTimers.push(setTimeout(() => {
      closeSurpriseStage();
    }, untilCutMs + SONG_FADE_MS));
  }

  const mektupSec = $("#mektup");
  let letterUnlocked = false;
  function unlockLetter() {
    if (letterUnlocked) return;
    letterUnlocked = true;
    mektupSec.hidden = false;
    mektupSec.classList.add("just-unlocked");
    setTimeout(() => {
      mektupSec.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }, 180);
  }

  function resumeMainMusic() {
    if (!audioMain.src) return;
    activeTrack = audioMain;
    if (audioMain.paused) audioMain.volume = 0.005;
    if (soundEnabled) {
      audioMain.play().then(() => {
        trackReady = true;
        fadeVolume(audioMain, 0.28, 1800);
        syncSoundUi();
      }).catch(() => {});
    }
  }

  function closeSurpriseStage() {
    clearSeqTimers();
    clearTimeout(crossfadeTimer);
    if (!audioFinal.paused) fadeVolume(audioFinal, 0, 1200, true);
    stageEl.classList.remove("visible");
    stageWhisper.classList.remove("show", "out");
    ringLayer.classList.remove("active", "fading");
    liliesLayer.classList.remove("active", "fading");
    if (ringEngine) ringEngine.freeze();
    if (liliesEngine) liliesEngine.freeze();
    setTimeout(() => {
      if (ringEngine) ringEngine.stop();
      if (liliesEngine) liliesEngine.stop();
      stageEl.hidden = true;
      stageOpen = false;
      document.documentElement.classList.remove("stage-open");
      kickSky();
      unlockLetter();
      resumeMainMusic();
    }, reduce ? 50 : 950);
  }

  $("#stageReplay").addEventListener("click", () => playSurpriseSequence(true));
  $("#stageClose").addEventListener("click", closeSurpriseStage);
  $("#watchAgainBtn").addEventListener("click", () => playSurpriseSequence(true));
  addEventListener("keydown", (e) => {
    if (stageEl.hidden) return;
    if (e.key === "Escape") { closeSurpriseStage(); return; }
    if (e.key === "Tab") {
      const focusables = [$("#stageReplay"), $("#stageClose")];
      const cur = focusables.indexOf(document.activeElement);
      e.preventDefault();
      focusables[e.shiftKey ? (cur <= 0 ? 1 : cur - 1) : (cur === 1 ? 0 : 1)].focus();
    }
  });

  function celebrate() {
    finished = true;
    stopHoldBlow();
    stopMic();
    cakeEl.classList.remove("windy");
    $("#cakeControls").hidden = true;
    $("#cakeHint").textContent = "Dileğin kabul olsun bebegimmm ♡";
    $("#finaleBig").textContent = S.sonBaslik;
    $("#finaleSmall").textContent = S.sonMesaj;
    switchToFinalMusic();
    setTimeout(() => {
      $("#finale").hidden = false;
      confetti();
      chime([523.25, 659.25, 783.99, 987.77, 1174.66], 90, 0.04);
    }, 300);
    setTimeout(() => playSurpriseSequence(false), 1350);
  }
  buildCandles();

  $("#relightBtn").addEventListener("click", () => {
    $("#finale").hidden = true;
    $("#cakeControls").hidden = false;
    $("#cakeHint").textContent = "Bir dilek daha tut askımmm ♡";
    buildCandles();
    chime([440, 587.33], 70, 0.03);
  });

  // Basılı tutarak üfle
  const holdBlowBtn = $("#holdBlowBtn");
  let holdTimer = null;
  function startHoldBlow(e) {
    if (finished || holdTimer) return;
    if (e && e.type === "keydown" && e.key !== " " && e.key !== "Enter") return;
    if (e && e.type === "keydown") e.preventDefault();
    holdBlowBtn.classList.add("blowing");
    cakeEl.classList.add("windy");
    blowRandom(2);
    holdTimer = setInterval(() => {
      blowRandom(2);
      if (finished) stopHoldBlow();
    }, 150);
  }
  function stopHoldBlow() {
    if (holdTimer) { clearInterval(holdTimer); holdTimer = null; }
    holdBlowBtn.classList.remove("blowing");
    cakeEl.classList.remove("windy");
  }
  holdBlowBtn.addEventListener("pointerdown", startHoldBlow);
  holdBlowBtn.addEventListener("pointerup", stopHoldBlow);
  holdBlowBtn.addEventListener("pointerleave", stopHoldBlow);
  holdBlowBtn.addEventListener("pointercancel", stopHoldBlow);
  holdBlowBtn.addEventListener("keydown", startHoldBlow);
  holdBlowBtn.addEventListener("keyup", stopHoldBlow);
  holdBlowBtn.addEventListener("blur", stopHoldBlow);

  // Mikrofonla üfleme
  let stream, ctx, raf, windOff;
  const micBtn = $("#micBtn"), micLabel = micBtn.querySelector("span");
  micBtn.addEventListener("click", async () => {
    if (stream) { stopMic(); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
    } catch {
      micLabel.textContent = "Mikrofon izni yok — basılı tut";
      micBtn.disabled = true;
      return;
    }
    activeTrack.volume = 0.10;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    micLabel.textContent = "Dinliyorum, üfle askımmm…";
    let last = 0;
    (function listen(now) {
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const rms = Math.sqrt(sum / buf.length);
      if (rms > 0.065) {
        cakeEl.classList.add("windy");
        clearTimeout(windOff);
        windOff = setTimeout(() => cakeEl.classList.remove("windy"), 260);
      }
      if (rms > 0.09 && now - last > 90) {
        last = now;
        blowRandom(rms > 0.2 ? 3 : 1);
      }
      raf = requestAnimationFrame(listen);
    })(0);
  });
  function stopMic() {
    cancelAnimationFrame(raf);
    clearTimeout(windOff);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (ctx) ctx.close();
    stream = ctx = null;
    if (soundEnabled && activeTrack === audioMain && !audioMain.paused) {
      fadeVolume(audioMain, 0.28, 400);
    }
    cakeEl.classList.remove("windy");
    if (!finished) micLabel.textContent = "Mikrofonla üfle";
  }

  /* ---------- Konfeti ---------- */
  const cv = $("#confetti"), cx = cv.getContext("2d");
  let parts = [], running = false;
  function confetti() {
    if (reduce) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ["#fbe0bc", "#f5c78e", "#f29cb4", "#d94f70", "#faf4ec"];
    for (let i = 0; i < 185; i++) {
      parts.push({
        x: innerWidth / 2 + (Math.random() - 0.5) * 110,
        y: innerHeight * 0.55,
        vx: (Math.random() - 0.5) * 16,
        vy: -Math.random() * 18 - 6,
        s: Math.random() * 6 + 4,
        r: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 0.25,
        c: colors[(Math.random() * colors.length) | 0],
        circle: Math.random() < 0.45,
        life: 0,
      });
    }
    if (!running) { running = true; requestAnimationFrame(step); }
  }
  function step() {
    cx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter((p) => p.y < innerHeight + 40 && p.life < 400);
    for (const p of parts) {
      p.vy += 0.32; p.vx *= 0.99; p.vy *= 0.99;
      p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life++;
      cx.save();
      cx.translate(p.x, p.y); cx.rotate(p.r);
      cx.fillStyle = p.c;
      if (p.circle) { cx.beginPath(); cx.arc(0, 0, p.s * 0.45, 0, 6.283); cx.fill(); }
      else { cx.scale(1, Math.cos(p.life * 0.15)); cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
      cx.restore();
    }
    if (parts.length) requestAnimationFrame(step);
    else { running = false; cx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  /* ---------- Yavaş otomatik gezinti (Hero -> Pasta) ---------- */
  const tourBtn = $("#tourBtn"), tourStopBtn = $("#tourStopBtn"), pastaSec = $("#pasta");
  let tourRaf = null;
  let tourLast = 0;

  function stopTour() {
    if (tourRaf !== null) { cancelAnimationFrame(tourRaf); tourRaf = null; }
    tourLast = 0;
    tourStopBtn.hidden = true;
    document.documentElement.classList.remove("auto-scrolling");
  }

  function startTour() {
    stopTour();
    const targetY = Math.max(0, pastaSec.getBoundingClientRect().top + scrollY - 24);
    if (reduce) {
      window.scrollTo({ top: targetY, behavior: "auto" });
      return;
    }
    document.documentElement.classList.add("auto-scrolling");
    tourStopBtn.hidden = false;
    const speedPxPerSec = 78; // Her detayı rahatça okuyabilecek akıcı hız
    let pos = scrollY;

    function step(now) {
      if (!tourLast) tourLast = now;
      const dt = Math.min((now - tourLast) / 1000, 0.05);
      tourLast = now;
      const endY = Math.max(0, pastaSec.getBoundingClientRect().top + scrollY - 24);
      const distLeft = endY - pos;
      if (distLeft <= 2) {
        window.scrollTo(0, endY);
        stopTour();
        return;
      }
      // Pastaya son 240px kala yumuşakça yavaşlayıp durur
      const easeOutFactor = Math.min(1, Math.max(0.18, distLeft / 240));
      pos += speedPxPerSec * easeOutFactor * dt;
      window.scrollTo(0, pos);
      tourRaf = requestAnimationFrame(step);
    }
    tourRaf = requestAnimationFrame(step);
  }

  tourBtn.addEventListener("click", startTour);
  tourStopBtn.addEventListener("click", stopTour);
  // Kullanıcı elle kaydırır veya dokunursa otomatik kaydırma anında durur
  addEventListener("wheel", stopTour, { passive: true });
  addEventListener("touchstart", stopTour, { passive: true });
  addEventListener("keydown", (e) => {
    if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key)) stopTour();
  });

  /* ---------- Bölümlerin sakin görünmesi ---------- */
  const io = new IntersectionObserver((ens) => ens.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }), { threshold: 0.15 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
})();
