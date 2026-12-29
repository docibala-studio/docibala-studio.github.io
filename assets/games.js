/* docibala.com "Oyunlarımız" vitrini: 5 saniyede bir sıradaki oyun. Dış kod yok, çerez yok, hiçbir şey kaydedilmez.
   Önceki/sonraki/durdur düğmeleri; fare üstündeyken ya da klavye odağı içerideyken bekler;
   "hareketi azalt" ayarında kendiliğinden dönmez. JavaScript yoksa iki oyun alt alta görünür. */
(function () {
  var root = document.querySelector(".games");
  if (!root) return;
  var slides = root.querySelectorAll(".slide"), dots = root.querySelectorAll(".dot");
  var box = root.querySelector(".slides"), pauseBtn = root.querySelector(".pause");
  if (slides.length < 2) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cur = 0, timer = null, userPaused = reduce, hover = false, focus = false, DELAY = 5000;

  root.classList.add("js-carousel");
  root.querySelector(".ctrl").hidden = false;
  root.querySelector(".dots").hidden = false;

  function show(n) {
    cur = (n + slides.length) % slides.length;
    for (var i = 0; i < slides.length; i++) {
      var on = i === cur;
      slides[i].classList.toggle("on", on);
      slides[i].setAttribute("aria-hidden", on ? "false" : "true");
      if ("inert" in slides[i]) slides[i].inert = !on;
      if (on) dots[i].setAttribute("aria-current", "true"); else dots[i].removeAttribute("aria-current");
    }
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function sync() {
    stop();
    var playing = !userPaused && !hover && !focus && !document.hidden;
    if (playing) timer = setInterval(function () { show(cur + 1); }, DELAY);
    box.setAttribute("aria-live", userPaused ? "polite" : "off");
    root.classList.toggle("paused", userPaused);
    pauseBtn.setAttribute("aria-label", userPaused ? pauseBtn.dataset.play : pauseBtn.dataset.pause);
    pauseBtn.setAttribute("aria-pressed", userPaused ? "true" : "false");
  }
  function go(n) { show(n); sync(); }

  root.querySelector(".prev").addEventListener("click", function () { go(cur - 1); });
  root.querySelector(".next").addEventListener("click", function () { go(cur + 1); });
  pauseBtn.addEventListener("click", function () { userPaused = !userPaused; sync(); });
  for (var d = 0; d < dots.length; d++) (function (i) { dots[i].addEventListener("click", function () { go(i); }); })(d);
  box.addEventListener("mouseenter", function () { hover = true; sync(); });
  box.addEventListener("mouseleave", function () { hover = false; sync(); });
  root.addEventListener("focusin", function () { focus = true; sync(); });
  root.addEventListener("focusout", function (e) { if (!root.contains(e.relatedTarget)) { focus = false; sync(); } });
  document.addEventListener("visibilitychange", sync);

  // parmakla kaydırma
  var x0 = null;
  box.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? cur + 1 : cur - 1);
  }, { passive: true });

  // #doci ya da #fluffonia ile gelinirse o oyun açılır
  function fromHash() {
    for (var i = 0; i < slides.length; i++) if (location.hash === "#" + slides[i].id) { show(i); return true; }
    return false;
  }
  window.addEventListener("hashchange", function () { if (fromHash()) sync(); });
  if (!fromHash()) show(0);
  sync();
})();

/* Fluffonia kartı: oyunun ana ekranından kaydedilmiş kısa döngü (sessiz). Yalnızca kart ekrandayken, o oyun seçiliyken
   ve sekme açıkken oynar; "hareketi azalt" açıksa ya da JavaScript yoksa sadece ilk kare görünür. */
(function () {
  var v = document.querySelector(".fl-stage video");
  if (!v || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var slide = v.closest(".slide"), seen = !("IntersectionObserver" in window), loaded = false;
  function on() {
    return seen && !document.hidden && (!slide || !document.querySelector(".js-carousel") || slide.classList.contains("on"));
  }
  function sync() {
    if (on()) {
      if (!loaded) { loaded = true; v.preload = "auto"; }
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    } else if (!v.paused) v.pause();
  }
  if (!seen) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; sync(); }).observe(v);
  document.addEventListener("visibilitychange", sync);
  if (slide && "MutationObserver" in window) new MutationObserver(sync).observe(slide, { attributes: true, attributeFilter: ["class"] });
  sync();
})();
