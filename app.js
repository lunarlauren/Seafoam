    /* Background taps create a clean ring; a hold keeps a small wake moving. */
    const seafoamShell = document.querySelector(".shell");
    const reducedMotionForRipple = window.matchMedia("(prefers-reduced-motion: reduce)");
    let backgroundPress = null;

    function makeBackgroundRipple(x, y, mode) {
      const ripple = document.createElement("span");
      ripple.className = "background-ripple" + (mode ? " " + mode : "");
      ripple.setAttribute("aria-hidden", "true");
      ripple.style.setProperty("--ripple-x", x + "px");
      ripple.style.setProperty("--ripple-y", y + "px");
      for (let index = 0; index < 3; index += 1) {
        const ring = document.createElement("span");
        ring.className = "ripple-ring ripple-ring--" + (index + 1);
        ring.setAttribute("aria-hidden", "true");
        ripple.appendChild(ring);
      }
      seafoamShell.appendChild(ripple);
      return ripple;
    }

    function finishBackgroundPress(pointerId, cancelled) {
      const press = backgroundPress;
      if (!press || press.pointerId !== pointerId) return;
      window.clearTimeout(press.timer);
      backgroundPress = null;

      if (press.ripple) {
        if (cancelled) {
          press.ripple.remove();
          return;
        }
        if (press.isHeld) {
          if (reducedMotionForRipple.matches) {
            press.ripple.remove();
          } else {
            press.ripple.classList.remove("background-ripple--held");
            press.ripple.classList.add("background-ripple--release");
            window.setTimeout(function () { press.ripple && press.ripple.remove(); }, 620);
          }
        }
        return;
      }

      if (!cancelled) {
        const ripple = makeBackgroundRipple(press.x, press.y,
          reducedMotionForRipple.matches ? "background-ripple--static" : "");
        if (reducedMotionForRipple.matches) {
          window.requestAnimationFrame(function () { ripple.style.opacity = "0"; });
          window.setTimeout(function () { ripple.remove(); }, 240);
        } else {
          window.setTimeout(function () { ripple.remove(); }, 2140);
        }
      }
    }

    if (seafoamShell) {
      seafoamShell.addEventListener("pointerdown", function (event) {
        if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
        if (event.target.closest("button, a, input, textarea, select, [role='button'], [contenteditable='true'], #infoModal, .player, .rail, .mobile-nav, .episode-info, .mobile-series-intro, .mobile-laurel")) return;
        if (backgroundPress) return;

        const press = {
          pointerId: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          startX: event.clientX,
          startY: event.clientY,
          isHeld: false,
          ripple: null,
          timer: 0
        };
        press.timer = window.setTimeout(function () {
          if (backgroundPress !== press) return;
          press.isHeld = true;
          press.ripple = makeBackgroundRipple(press.x, press.y,
            reducedMotionForRipple.matches ? "background-ripple--static" : "background-ripple--held");
        }, 340);
        backgroundPress = press;
      }, { passive: true });

      window.addEventListener("pointerup", function (event) {
        finishBackgroundPress(event.pointerId, false);
      });
      window.addEventListener("pointercancel", function (event) {
        finishBackgroundPress(event.pointerId, true);
      });
      window.addEventListener("pointermove", function (event) {
        const press = backgroundPress;
        if (!press || press.pointerId !== event.pointerId) return;
        if (Math.hypot(event.clientX - press.startX, event.clientY - press.startY) > 14) {
          finishBackgroundPress(event.pointerId, true);
        }
      }, { passive: true });
    }

    const trailPreference = window.matchMedia("(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)");
    const cursorTrail = document.querySelector(".cursor-trail");
    // The highlight follows the pointer only on glass controls. Newly opened files share this handler.
    let litControl = null;
    function clearGlassLight() {
      if (!litControl) return;
      litControl.style.removeProperty("--light-x");
      litControl.style.removeProperty("--light-y");
      litControl = null;
    }

    seafoamShell.addEventListener("pointermove", function (event) {
      if (!trailPreference.matches || event.pointerType === "touch") return;
      const control = event.target.closest(".pearl");
      if (control !== litControl) clearGlassLight();
      if (!control) return;
      litControl = control;
      const bounds = control.getBoundingClientRect();
      control.style.setProperty("--light-x", (event.clientX - bounds.left) + "px");
      control.style.setProperty("--light-y", (event.clientY - bounds.top) + "px");
    }, { passive: true });
    seafoamShell.addEventListener("pointerleave", clearGlassLight);
    trailPreference.addEventListener("change", clearGlassLight);

    let lastTrailTime = -Infinity;
    let lastTrailX = -Infinity;
    let lastTrailY = -Infinity;

    window.addEventListener("pointermove", function (event) {
      if (!trailPreference.matches || event.pointerType !== "mouse" || !cursorTrail) return;
      if (event.timeStamp - lastTrailTime < 25 || Math.hypot(event.clientX - lastTrailX, event.clientY - lastTrailY) < 6) return;

      lastTrailTime = event.timeStamp;
      lastTrailX = event.clientX;
      lastTrailY = event.clientY;
      const bubble = document.createElement("i");
      bubble.style.left = event.clientX + "px";
      bubble.style.top = event.clientY + "px";
      cursorTrail.appendChild(bubble);
      window.setTimeout(() => bubble.remove(), 300);
    }, { passive: true });

    /* Gentle scroll parallax: move the star layer, never track the pointer. */
    let parallaxFrame = 0;
    function updateBackgroundParallax() {
      if (parallaxFrame || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      parallaxFrame = window.requestAnimationFrame(() => {
        const offset = Math.min(window.scrollY * 0.06, 30);
        document.documentElement.style.setProperty("--parallax-y", offset + "px");
        parallaxFrame = 0;
      });
    }
    window.addEventListener("scroll", updateBackgroundParallax, { passive: true });
    updateBackgroundParallax();

    /* Show only playing footage. The original clip's still covers blocked autoplay and errors. */
    function scheduleAmbientVideo() {
      const ambient = document.querySelector("#ambientVideo");
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (!ambient || reducedMotion.matches || navigator.connection?.saveData) return;

      function attachPlayer() {
        if (reducedMotion.matches) return;

        const videoId = "lwFjb6KHm88";
        const options = new URLSearchParams({
          controls: "0",
          disablekb: "1",
          fs: "0",
          loop: "1",
          playlist: videoId,
          playsinline: "1",
          enablejsapi: "1",
          origin: window.location.origin,
        });
        const frame = document.createElement("iframe");
        frame.src = "https://www.youtube-nocookie.com/embed/" + videoId + "?" + options;
        frame.id = "ambientPlayer";
        frame.title = "Ambient ocean waves";
        frame.tabIndex = -1;
        frame.allow = "autoplay";
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        ambient.appendChild(frame);

        const hidePlayer = function () { ambient.classList.remove("is-playing"); };
        new window.YT.Player(frame, {
          events: {
            onReady: function ({ target }) {
              if (reducedMotion.matches) return;
              target.mute();
              target.playVideo();
            },
            onStateChange: function ({ data }) {
              ambient.classList.toggle("is-playing", data === window.YT.PlayerState.PLAYING);
            },
            onAutoplayBlocked: hidePlayer,
            onError: hidePlayer,
          },
        });
      }

      function loadPlayerApi() {
        if (reducedMotion.matches) return;
        if (window.YT?.Player) {
          attachPlayer();
          return;
        }
        window.onYouTubeIframeAPIReady = attachPlayer;
        const api = document.createElement("script");
        api.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(api);
      }

      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(loadPlayerApi, { timeout: 2500 });
      } else {
        window.setTimeout(loadPlayerApi, 1200);
      }
    }

    window.addEventListener("load", scheduleAmbientVideo, { once: true });

    /* EPISODE EDITING:
       Add each YouTube video ID in videoId. The ID is the part after "v=" in its URL.
       Titles and summaries can be changed here. Blank IDs are listed but do not replace the playing video.
       Episodes 1–4 and 6 are editable slots until their final titles and links are added.
    */
    const episodes = [
      { number: "01", title: "Begin Again", description: "After waking far from Earth, Alex tries to make sense of her new surroundings. Meeting Yunoire gives her a first connection to this unfamiliar world.", videoId: "LBONHKKhdYk", startSeconds: 1 },
      { number: "02", title: "The Dark Side of the Moon", description: "As Alex settles into life on the new world, she begins to notice that its beauty hides unsettling truths.", videoId: "bEexbCSNDW0" },
      { number: "03", title: "World Away", description: "Alex and Yunoire grow closer while comparing what they know about their worlds—and what neither of them can explain.", videoId: "woa_XZvQyeE" },
      { number: "04", title: "Trouble", description: "Tension rises among the crew as the expedition pushes forward, testing the fragile trust they have built.", videoId: "fMMxjRrJCSQ", poster: "./assets/episode-04.webp" },
      { number: "05", title: "The Moon: Reversed", description: "Alex questions her alliances while answers may be buried in her unconscious.", videoId: "-9wHI0Xynkg", poster: "./assets/episode-05.webp" },
      { number: "06", title: "Space Invader", description: "An unexpected presence unsettles the ship and forces the crew to reconsider what they thought they understood.", videoId: "NDYAiRJdT38" },
      { number: "07", title: "Pouring Rain", description: "With pressure mounting, Alex finds herself relying on people she is not sure she can trust.", videoId: "ho-a8dA5n1I" },
      { number: "08", title: "Crashing Waves", description: "The expedition enters dangerous waters, and the crew must work together to face what lies ahead.", videoId: "Kn8JkIpY-l4" },
      { number: "09", title: "Game Over", description: "The crew reaches a turning point. Their decisions now carry consequences for everyone aboard.", videoId: "0jO58onY4Sk" }
    ];

    const characters = [
      {
        name: "Alex",
        initials: "A",
        color: "linear-gradient(145deg,#0c3478,#061936)",
        image: "./alex.webp",
        bio: "Taken far from Earth, Alex wants answers about how she got here. Aboard a ship full of strangers, she has to decide who she can trust.",
        birthday: "March 28",
        zodiac: "Aries",
        bloodType: "O−",
      },
      {
        name: "Yunoire",
        initials: "Y",
        color: "linear-gradient(145deg,#0c3478,#061936)",
        image: "./yunoire.webp",
        bio: "Yunoire is a stowaway aboard the ship and one of Alex’s first friends far from Earth. Their bond deepens as the crew’s loyalties pull in different directions.",
        birthday: "February 27",
        zodiac: "Pisces",
        bloodType: "AB+",
      },
      {
        name: "Jack",
        initials: "J",
        color: "linear-gradient(145deg,#0c3478,#061936)",
        image: "./jack.webp",
        bio: "Jack is a steady ally to Alex aboard the ship. When things get rough, she knows she can count on him.",
        birthday: "May 7",
        zodiac: "Taurus",
        bloodType: "O+",
      },
      {
        name: "Charlotte",
        initials: "C",
        color: "linear-gradient(145deg,#0c3478,#061936)",
        image: "./charlotte.webp",
        bio: "A decisive member of the crew whose choices carry real consequences for the people around her.",
        birthday: "January 8",
        zodiac: "Capricorn",
        bloodType: "A+",
      },
      {
        name: "Apollo",
        initials: "A",
        color: "linear-gradient(145deg,#0c3478,#061936)",
        image: "./apollo.webp",
        bio: "A charismatic presence with influence over the crew—and intentions that are not always easy to see.",
        birthday: "August 8",
        zodiac: "Leo",
        bloodType: "B−",
      },
    ];

    const modal = document.querySelector("#infoModal");
    const modalBody = document.querySelector("#modalBody");
    const modalHeading = document.querySelector("#modalHeading");
    const videoFrame = document.querySelector("#videoFrame");
    const playVideoButton = document.querySelector("#playVideo");
    const videoPoster = document.querySelector("#videoPoster");
    const playerMessage = document.querySelector("#playerMessage");
    const panelButtons = Array.from(document.querySelectorAll("[data-panel]"));
    let activeEpisode = "05";
    let videoStarted = false;
    let soundEnabled = false;
    let audioContext;
    let modalReturnFocus = null;

    /* Short optional chime. Sound is off until the visitor switches it on. */
    function playChime() {
      if (!soundEnabled) return;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioContext) audioContext = new AudioContextClass();
      const oscillator = audioContext.createOscillator();
      const volume = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = 520;
      volume.gain.setValueAtTime(.035, audioContext.currentTime);
      volume.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + .12);
      oscillator.connect(volume);
      volume.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + .12);
    }

    function portraitMarkup(character) {
      const picture = character.image
        ? '<img src="' + character.image + '" alt="' + character.name + '" loading="lazy" decoding="async">'
        : character.initials;
      return '<span class="portrait" style="--portrait-bg:' + character.color + '">' + picture + '</span>';
    }

    function setPanelButtonState(name) {
      panelButtons.forEach(function (button) {
        button.setAttribute("aria-pressed", String(button.dataset.panel === name));
      });
    }

    function prepareModal(panelName = "") {
      if (modal.hidden) modalReturnFocus = document.activeElement;
      modal.hidden = false;
      modal.setAttribute("aria-modal", "true");
      modalHeading.setAttribute("tabindex", "-1");
      ["left", "top", "bottom", "transform"].forEach(function (property) {
        modal.style.removeProperty(property);
      });
      setPanelButtonState(panelName);
      modalBody.scrollTop = 0;
    }

    function focusModalHeading() {
      modalHeading.focus({ preventScroll: true });
    }

    function openPanel(name) {
      prepareModal(name);
      renderPanel(name);
      focusModalHeading();
      playChime();
    }

    function openPoster() {
      prepareModal();
      modalHeading.textContent = "Seafoam · Best Poster";
      modalBody.innerHTML = '<img class="poster-view" src="./best-poster.webp" alt="Seafoam Best Poster award artwork">';
      focusModalHeading();
    }

    function closePanel() {
      modal.hidden = true;
      modal.setAttribute("aria-modal", "false");
      setPanelButtonState("");
      const trigger = modalReturnFocus;
      modalReturnFocus = null;
      if (trigger && trigger.isConnected && typeof trigger.focus === "function") trigger.focus();
    }

    function renderPanel(name) {
      const headings = {
        episodes: "More videos",
        characters: "Meet the characters",
        social: "Seafoam on Instagram",
        contact: "Follow the series",
        about: "About Seafoam"
      };
      modalHeading.textContent = headings[name] || "Seafoam information";

      if (name === "episodes") {
        modalBody.innerHTML =
          '<h2 class="modal-title">Season one · 9 episodes</h2>' +
          '<p class="modal-lede">Choose an episode to watch it in the player.</p>' +
          '<div class="episode-list">' +
          episodes.map(function (episode) {
            const status = episode.videoId
              ? '<small class="episode-current" aria-hidden="true">Selected</small>'
              : '<small>Video link to be added</small>';
            const action = episode.videoId ? '<span class="episode-play-icon" aria-hidden="true"></span>' : '';
            return '<button class="episode-card pearl" type="button" data-episode="' + episode.number + '" aria-current="' + String(episode.number === activeEpisode) + '">' +
              '<span class="episode-number">' + episode.number + '</span>' +
              '<span><strong>' + episode.title + '</strong>' + status + '</span>' +
              action + '</button>';
          }).join("") +
          '</div>' +
          '<a class="watch-button pearl episode-youtube-link" href="https://www.youtube.com/@AphrosAnimation" target="_blank" rel="noopener">Watch on YouTube <svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12" fill="none"><path d="M4 12 12 4M6 4h6v6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></a>';
        modalBody.querySelectorAll("[data-episode]").forEach(function (button) {
          button.addEventListener("click", function () { chooseEpisode(button.dataset.episode); });
        });
      }

      if (name === "characters") {
        modalBody.innerHTML =
          '<h2 class="modal-title">Characters</h2>' +
          '<p class="modal-lede">Tap a profile to open its description. Meet the five characters at the heart of the series.</p>' +
          '<div class="character-grid">' +
          characters.map(function (character, index) {
            return '<button class="character-card gloss-button pearl" type="button" data-character="' + index + '">' +
              portraitMarkup(character) +
              '<span><strong>' + character.name + '</strong><small>Open character profile</small></span>' +
              '</button>';
          }).join("") +
          '</div>';
        modalBody.querySelectorAll("[data-character]").forEach(function (button) {
          button.addEventListener("click", function () {
            renderCharacter(Number(button.dataset.character));
            playChime();
          });
        });
      }

      if (name === "social") {
        modalBody.innerHTML =
          '<h2 class="modal-title">Instagram</h2>' +
          '<p class="modal-lede">Follow the art, animation, and making of Seafoam.</p>' +
          '<div class="instagram-preview"><span class="instagram-mark" aria-hidden="true">◎</span><div><strong>@aphrosanimation</strong><small>Aphros Animation · Seafoam</small></div></div>' +
          '<a class="contact-link instagram-visit" href="https://www.instagram.com/aphrosanimation/" target="_blank" rel="noopener">View latest posts <span aria-hidden="true">→</span></a>' +
          '<p class="modal-note">Instagram posts open on Instagram.</p>';
      }

      if (name === "contact") {
        modalBody.innerHTML =
          '<h2 class="modal-title">Follow the project</h2>' +
          '<p class="modal-lede">Watch new episodes and follow the art behind Seafoam.</p>' +
          '<div class="contact-box"><p>Created by Laur3n · Aphros Animation</p>' +
          '<a class="contact-link" href="https://www.youtube.com/@AphrosAnimation" target="_blank" rel="noopener">YouTube</a>' +
          '<a class="contact-link" href="https://www.instagram.com/aphrosanimation/" target="_blank" rel="noopener">Instagram</a></div>';
      }

      if (name === "about") {
        modalBody.innerHTML =
          '<h2 class="modal-title">About Seafoam</h2>' +
          '<p class="modal-lede">An animated sci-fantasy romance web series created by Laur3n.</p>' +
          '<p class="about-copy">Taken from Earth, Alex finds a berth on a ship divided by conflicting alliances. She grows close to Yunoire, a stowaway, and starts to think of the crew as her own. When a favor for one friend means betraying another, Alex has to decide what she owes the people who gave her a home.</p>' +
          '<div class="fact-list"><span class="fact">Original animation</span><span class="fact">Sci-fantasy</span><span class="fact">Created by Laur3n</span></div>';
      }
    }

    function renderCharacter(index) {
      const character = characters[index];
      modalHeading.textContent = character.name;
      modalBody.innerHTML =
        '<button class="social-link" type="button" id="backToCharacters">← All character files</button>' +
        '<div class="character-detail">' +
        portraitMarkup(character).replace('class="portrait"', 'class="portrait character-portrait"') +
        '<div><p class="eyebrow">SEAFOAM PERSONNEL FILE</p><h2 class="modal-title">' + character.name + '</h2>' +
        '<div class="dossier-tabs" role="tablist" aria-label="' + character.name + ' file sections">' +
        '<button class="dossier-tab pearl is-active" type="button" data-file-tab="background" aria-selected="true">Background</button>' +
        '<button class="dossier-tab pearl" type="button" data-file-tab="details" aria-selected="false">Personal details</button></div>' +
        '<div class="dossier-content" id="dossierContent"><p class="about-copy">' + character.bio + '</p></div></div></div>';
      focusModalHeading();
      modalBody.querySelector("#backToCharacters").addEventListener("click", function () {
        renderPanel("characters");
        focusModalHeading();
        playChime();
      });
      modalBody.querySelectorAll("[data-file-tab]").forEach(function (button) {
        button.addEventListener("click", function () {
          modalBody.querySelectorAll("[data-file-tab]").forEach(function (tab) { tab.classList.remove("is-active"); tab.setAttribute("aria-selected", "false"); });
          button.classList.add("is-active");
          button.setAttribute("aria-selected", "true");
          modalBody.querySelector("#dossierContent").innerHTML = button.dataset.fileTab === "details"
            ? '<dl class="dossier-facts">' +
                '<div><dt>Birthday</dt><dd>' + character.birthday + '<small class="dossier-zodiac">' + character.zodiac + '</small></dd></div>' +
                '<div><dt>Blood type</dt><dd>' + character.bloodType + '</dd></div>' +
              '</dl>'
            : '<p class="about-copy">' + character.bio + '</p>';
          playChime();
        });
      });
    }

    function episodeEmbedUrl(episode, autoplay = false) {
      const params = new URLSearchParams({ rel: "0" });
      if (episode.startSeconds) params.set("start", episode.startSeconds);
      if (autoplay) {
        params.set("autoplay", "1");
        params.set("mute", "1");
        params.set("playsinline", "1");
      }
      return "https://www.youtube-nocookie.com/embed/" + episode.videoId + "?" + params;
    }

    function chooseEpisode(number) {
      const episode = episodes.find(function (item) { return item.number === number; });
      if (!episode) return;
      if (!episode.videoId) {
        playerMessage.textContent = "This episode is listed; add its YouTube video ID in the episode list to play it.";
        playerMessage.hidden = false;
        playChime();
        return;
      }

      activeEpisode = episode.number;
      videoFrame.title = "Seafoam Episode " + Number(episode.number) + " — " + episode.title;
      if (videoStarted) {
        videoFrame.src = episodeEmbedUrl(episode);
      } else {
        playVideoButton.style.setProperty("--poster-image", "none");
        videoPoster.dataset.fallback = "";
        videoPoster.classList.remove("is-unavailable");
        videoPoster.src = episode.poster || "https://i.ytimg.com/vi/" + episode.videoId + "/maxresdefault.jpg";
        playVideoButton.setAttribute("aria-label", "Play Seafoam episode " + Number(episode.number) + ": " + episode.title);
      }
      document.querySelector("#episodeEyebrow").textContent = "Episode " + episode.number;
      document.querySelector("#episodeTitle").textContent = episode.title;
      document.querySelector("#episodeDescription").textContent = episode.description;
      playerMessage.hidden = true;
      modalBody.querySelectorAll("[data-episode]").forEach(function (button) {
        button.setAttribute("aria-current", String(button.dataset.episode === number));
      });
      playChime();
    }

    function syncPosterLens() {
      const available = videoPoster.naturalWidth > 120;
      videoPoster.classList.toggle("is-unavailable", !available);
      playVideoButton.style.setProperty("--poster-image", available ? 'url("' + videoPoster.currentSrc + '")' : "none");
    }
    videoPoster.addEventListener("load", syncPosterLens);
    if (videoPoster.complete) syncPosterLens();

    videoPoster.addEventListener("error", function () {
      playVideoButton.style.setProperty("--poster-image", "none");
      if (videoPoster.dataset.fallback) {
        videoPoster.classList.add("is-unavailable");
        return;
      }
      videoPoster.dataset.fallback = "true";
      videoPoster.src = "https://i.ytimg.com/vi/" + episodes.find(function (item) { return item.number === activeEpisode; }).videoId + "/hqdefault.jpg";
    });

    playVideoButton.addEventListener("click", function () {
      const episode = episodes.find(function (item) { return item.number === activeEpisode; });
      if (!episode || !episode.videoId) return;
      videoStarted = true;
      videoFrame.title = "Seafoam Episode " + Number(episode.number) + " — " + episode.title;
      videoFrame.src = episodeEmbedUrl(episode, true);
      videoFrame.hidden = false;
      playVideoButton.hidden = true;
    });

    panelButtons.forEach(function (button) {
      button.addEventListener("click", function () { openPanel(button.dataset.panel); });
    });
    document.querySelector("#homeButton").addEventListener("click", function () {
      closePanel();
      playChime();
    });
    document.querySelector("#closeModal").addEventListener("click", closePanel);
    document.querySelector("#openPoster").addEventListener("click", openPoster);
    document.querySelector("#soundToggle").addEventListener("click", function (event) {
      soundEnabled = !soundEnabled;
      event.currentTarget.setAttribute("aria-pressed", String(soundEnabled));
      event.currentTarget.textContent = soundEnabled ? "Sound: on" : "Sound: off";
      playChime();
    });
    /* Keep keyboard navigation inside an open information window. */
    document.addEventListener("keydown", function (event) {
      if (modal.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closePanel();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(modal.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter(function (element) {
        return element.getClientRects().length > 0;
      });
      if (!focusable.length) {
        event.preventDefault();
        modalHeading.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === modalHeading)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!modal.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    });

    /* Desktop-only window dragging; keep the title bar reachable on resize. */
    const modalHandle = document.querySelector("#modalHandle");
    let activeDrag = null;
    function clampModalPosition(left, top) {
      const rect = modal.getBoundingClientRect();
      const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
      const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
      modal.style.left = Math.max(8, Math.min(maxLeft, left)) + "px";
      modal.style.top = Math.max(8, Math.min(maxTop, top)) + "px";
    }
    function stopModalDrag() {
      if (!activeDrag) return;
      const pointerId = activeDrag.pointerId;
      activeDrag = null;
      if (modalHandle.hasPointerCapture(pointerId)) modalHandle.releasePointerCapture(pointerId);
    }
    modalHandle.addEventListener("pointerdown", function (event) {
      if (activeDrag || event.button !== 0 || event.target.closest("button") ||
          modal.hidden || window.matchMedia("(max-width: 820px)").matches ||
          event.pointerType === "touch") return;
      const rect = modal.getBoundingClientRect();
      activeDrag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        left: rect.left,
        top: rect.top
      };
      modal.style.bottom = "auto";
      modal.style.transform = "none";
      clampModalPosition(rect.left, rect.top);
      modalHandle.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    modalHandle.addEventListener("pointermove", function (event) {
      if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
      clampModalPosition(
        activeDrag.left + event.clientX - activeDrag.startX,
        activeDrag.top + event.clientY - activeDrag.startY
      );
    });
    modalHandle.addEventListener("pointerup", function (event) {
      if (activeDrag && event.pointerId === activeDrag.pointerId) stopModalDrag();
    });
    modalHandle.addEventListener("pointercancel", stopModalDrag);
    modalHandle.addEventListener("lostpointercapture", function () { activeDrag = null; });

    /* Clear desktop drag coordinates when the viewport becomes a mobile layout. */
    window.addEventListener("resize", function () {
      if (modal.hidden) return;
      if (window.matchMedia("(max-width: 820px)").matches) {
        stopModalDrag();
        ["left", "top", "bottom", "transform"].forEach(function (property) {
          modal.style.removeProperty(property);
        });
      }
    });

    document.querySelector("#year").textContent = new Date().getFullYear();
