(function () {
  var STORAGE = "seanna-lang";

  function currentLang() {
    try {
      var q = new URLSearchParams(location.search).get("lang");
      if (q === "zh" || q === "zh-HK") return "zh-HK";
      if (q === "en") return "en";
      var stored = localStorage.getItem(STORAGE);
      if (stored === "zh-HK" || stored === "en") return stored;
    } catch (e) {}
    return "en";
  }

  function isLangExemptHref(href, anchor) {
    if (!href) return true;
    if (/^(mailto:|tel:|https?:|javascript:)/i.test(href)) return true;
    if (href.charAt(0) === "#") return true;
    if (anchor && anchor.hasAttribute("download")) return true;
    var path = href.split("#")[0].split("?")[0];
    if (/\.pdf$/i.test(path)) return true;
    return false;
  }

  function withLang(href, lang) {
    if (isLangExemptHref(href)) return href;
    var parts = href.split("#");
    var pathQuery = parts[0];
    var hash = parts.length > 1 ? "#" + parts.slice(1).join("#") : "";
    var path = pathQuery.split("?")[0];
    if (!path) return href;
    return path + "?lang=" + lang + hash;
  }

  function rewriteLinks(lang) {
    document.querySelectorAll("a[href]").forEach(function (a) {
      var href = a.getAttribute("href");
      if (isLangExemptHref(href, a)) return;
      a.setAttribute("href", withLang(href, lang));
    });
  }

  function applyLang(lang, opts) {
    opts = opts || {};
    var l = lang === "zh-HK" ? "zh-HK" : "en";
    document.documentElement.lang = l;
    try { localStorage.setItem(STORAGE, l); } catch (e) {}

    document.querySelectorAll(".lang-switch button[data-lang]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang") === l ? "true" : "false");
    });

    var title = document.querySelector("title");
    if (title) {
      var t = title.getAttribute(l === "zh-HK" ? "data-zh" : "data-en");
      if (t) document.title = t;
    }

    document.querySelectorAll("img[data-alt-en], video[data-alt-en]").forEach(function (el) {
      var alt = el.getAttribute(l === "zh-HK" ? "data-alt-zh" : "data-alt-en");
      if (!alt) return;
      if (el.tagName === "VIDEO") el.setAttribute("aria-label", alt);
      else el.setAttribute("alt", alt);
    });

    var toggle = document.querySelector(".menu-toggle");
    if (toggle) {
      toggle.setAttribute("aria-label", l === "zh-HK" ? "選單" : "Menu");
    }

    rewriteLinks(l);

    if (opts.updateUrl) {
      try {
        var url = new URL(window.location.href);
        url.searchParams.set("lang", l);
        history.replaceState(null, "", url.pathname + url.search + url.hash);
      } catch (e) {}
    }
  }

  applyLang(currentLang());

  function closeMenu() {
    var overlay = document.getElementById("site-menu");
    var toggle = document.querySelector(".menu-toggle");
    if (!overlay || !toggle) return;
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    toggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
  }

  function openMenu() {
    var overlay = document.getElementById("site-menu");
    var toggle = document.querySelector(".menu-toggle");
    if (!overlay || !toggle) return;
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
    toggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("menu-open");
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyLang(currentLang());

    document.querySelectorAll(".lang-switch button[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyLang(btn.getAttribute("data-lang"), { updateUrl: true });
      });
    });

    var toggle = document.querySelector(".menu-toggle");
    var overlay = document.getElementById("site-menu");
    if (toggle && overlay) {
      toggle.addEventListener("click", function () {
        if (toggle.getAttribute("aria-expanded") === "true") closeMenu();
        else openMenu();
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeMenu();
      });
      overlay.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", closeMenu);
      });
    }

    setupAutoplayVideos();
    setupTileHoverVideos();
    setupIntroScroll();
    setupYearTabs();
    setupBackToTop();
  });

  function setupAutoplayVideos() {
    var videos = document.querySelectorAll(".feature video, .hero-video video");
    if (!videos.length) return;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function labelVideo(v) {
      var lang = document.documentElement.lang === "zh-HK" ? "zh" : "en";
      var label = v.getAttribute(lang === "zh" ? "data-alt-zh" : "data-alt-en");
      if (label) v.setAttribute("aria-label", label);
    }

    videos.forEach(function (v) {
      v.muted = true;
      v.playsInline = true;
      v.setAttribute("muted", "");
      labelVideo(v);
      if (reduce) {
        v.removeAttribute("autoplay");
        v.pause();
        return;
      }
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) v.play().catch(function () {});
            else v.pause();
          });
        }, { threshold: 0.35 });
        io.observe(v.closest(".feature, .hero-video") || v);
      } else {
        v.play().catch(function () {});
      }
    });

    document.querySelectorAll(".lang-switch button[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        videos.forEach(labelVideo);
      });
    });
  }


  function setupTileHoverVideos() {
    var videos = document.querySelectorAll(".page-work .tile video, .tile video");
    if (!videos.length) return;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    function resetVideo(v) {
      v.pause();
      try {
        if (v.currentTime !== 0) v.currentTime = 0;
      } catch (e) {}
    }

    function flash(frame) {
      if (reduce.matches || !frame) return;
      frame.classList.remove("is-flashing");
      void frame.offsetWidth;
      frame.classList.add("is-flashing");
    }

    function syncPlayback(v, frame, state) {
      var on = !reduce.matches && (state.hovering || state.focusing);
      if (!on) {
        var wasPlaying = !!(frame && frame.classList.contains("is-playing"));
        if (frame) frame.classList.remove("is-playing");
        resetVideo(v);
        if (wasPlaying) flash(frame);
        return;
      }
      var play = v.play();
      if (play && typeof play.then === "function") {
        play.then(function () {
          if (!reduce.matches && (state.hovering || state.focusing) && frame) {
            if (!frame.classList.contains("is-playing")) {
              frame.classList.add("is-playing");
              flash(frame);
            }
          } else {
            if (frame) frame.classList.remove("is-playing");
            resetVideo(v);
          }
        }).catch(function () {});
      }
    }

    videos.forEach(function (v) {
      var tile = v.closest(".tile") || v;
      var frame = v.closest(".tile-frame") || tile;
      var state = { hovering: false, focusing: false };
      v.muted = true;
      v.playsInline = true;
      v.setAttribute("muted", "");
      v.removeAttribute("autoplay");
      v.setAttribute("aria-hidden", "true");
      if (frame) {
        frame.classList.remove("is-playing");
        frame.addEventListener("animationend", function (e) {
          if (e.animationName === "work-tile-flash") frame.classList.remove("is-flashing");
        });
      }
      resetVideo(v);

      if (canHover) {
        tile.addEventListener("pointerenter", function (e) {
          if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
          state.hovering = true;
          syncPlayback(v, frame, state);
        });
        tile.addEventListener("pointerleave", function (e) {
          if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
          state.hovering = false;
          syncPlayback(v, frame, state);
        });
      }

      tile.addEventListener("focusin", function () {
        state.focusing = true;
        syncPlayback(v, frame, state);
      });
      tile.addEventListener("focusout", function (e) {
        if (e.relatedTarget && tile.contains(e.relatedTarget)) return;
        state.focusing = false;
        syncPlayback(v, frame, state);
      });
    });
  }

  function setupIntroScroll() {
    var intro = document.querySelector(".intro");
    var line = intro && intro.querySelector(".intro-line");
    if (!intro || !line) return;

    var chunks = line.querySelectorAll(".intro-chunk");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var ticking = false;

    function clamp01(n) {
      return Math.min(1, Math.max(0, n));
    }

    function opacityFor(step, y, vh) {
      if (step === 1) return clamp01((vh - y) / vh);
      if (step === 2) return clamp01((vh - (y - 1.5 * vh)) / vh);
      return clamp01((vh - (y - 2.15 * vh)) / vh);
    }

    function update() {
      ticking = false;
      if (reduce.matches) {
        line.style.opacity = "";
        line.style.transform = "";
        chunks.forEach(function (el) {
          el.style.opacity = "";
          el.style.transform = "";
        });
        return;
      }
      var y = Math.max(0, -intro.getBoundingClientRect().top);
      var vh = window.innerHeight || 1;
      chunks.forEach(function (el) {
        if (el.offsetParent === null && !el.offsetWidth) return;
        var step = parseInt(el.getAttribute("data-step"), 10) || 1;
        el.style.opacity = String(opacityFor(step, y, vh));
        el.style.transform = "";
      });
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    if (typeof reduce.addEventListener === "function") {
      reduce.addEventListener("change", update);
    }
    document.querySelectorAll(".lang-switch button[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", onScroll);
    });
  }


  function setupYearTabs() {
    var root = document.querySelector("[data-project-tabs], [data-year-tabs]");
    if (!root) return;
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;
    var panels = tabs.map(function (tab) {
      return document.getElementById(tab.getAttribute("aria-controls"));
    });

    function tabId(tab) {
      return tab.getAttribute("data-tab") || tab.getAttribute("data-year") || "";
    }

    function validId(id) {
      return tabs.some(function (tab) { return tabId(tab) === id; });
    }

    function idFromValue(value) {
      var raw = String(value || "").replace(/^#/, "");
      if (validId(raw)) return raw;
      var ym = raw.match(/(20\d{2})/);
      if (ym && validId(ym[1])) return ym[1];
      return "";
    }

    function requestedId() {
      var id = "";
      try {
        var params = new URLSearchParams(location.search);
        id = idFromValue(params.get("tab") || params.get("year") || "");
      } catch (e) {}
      var fromHash = idFromValue((location.hash || "").replace(/^#/, ""));
      if (fromHash) id = fromHash;
      return validId(id) ? id : tabId(tabs[0]);
    }

    function selectTab(id, opts) {
      opts = opts || {};
      var found = null;
      tabs.forEach(function (tab) {
        if (tabId(tab) === id) found = tab;
      });
      if (!found) found = tabs[0];
      tabs.forEach(function (tab, i) {
        var on = tab === found;
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.tabIndex = on ? 0 : -1;
        if (panels[i]) {
          if (on) panels[i].removeAttribute("hidden");
          else panels[i].setAttribute("hidden", "");
        }
      });
      if (opts.updateUrl !== false) {
        try {
          var url = new URL(window.location.href);
          url.searchParams.delete("year");
          url.searchParams.delete("tab");
          url.hash = tabId(found);
          history.replaceState(null, "", url.pathname + url.search + url.hash);
        } catch (e) {}
      }
      if (opts.focus) found.focus();
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () {
        selectTab(tabId(tab), { updateUrl: true });
      });
      tab.addEventListener("keydown", function (e) {
        var next = -1;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        else return;
        e.preventDefault();
        selectTab(tabId(tabs[next]), { updateUrl: true, focus: true });
      });
    });

    selectTab(requestedId(), { updateUrl: true });

    window.addEventListener("hashchange", function () {
      selectTab(requestedId(), { updateUrl: true });
    });
  }

  // Discourage casual right-click save and drag-off of media/links.
  // Does not block text selection, keyboard nav, language switch, or playback.

  function setupBackToTop() {
    document.querySelectorAll("[data-back-to-top]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        var reduce = false;
        try {
          reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        } catch (err) {}
        if (typeof window.scrollTo === "function") {
          window.scrollTo({ top: 0, left: 0, behavior: reduce ? "auto" : "smooth" });
        } else {
          window.scrollTo(0, 0);
        }
      });
    });
  }

  function setupCasualProtect() {
    document.addEventListener("contextmenu", function (e) {
      e.preventDefault();
    });
    document.addEventListener("dragstart", function (e) {
      e.preventDefault();
    });
    document.querySelectorAll("img, video, a").forEach(function (el) {
      el.setAttribute("draggable", "false");
    });
  }

  setupCasualProtect();
})();
