const BackgroundMusic = (() => {
  const tracks = [
    "l-appel-du-tres-haut.mp3", "la-paix-interieure-02.mp3", "la-paix-interieure.mp3",
    "le-premier-souffle-02.mp3", "le-premier-souffle.mp3", "le-repos-de-l-ame.mp3",
    "le-silence-de-dieu-02.mp3", "le-silence-de-dieu.mp3",
    "le-vent-de-la-grace-02.mp3", "le-vent-de-la-grace.mp3"
  ];
  const audio = document.getElementById("background-music");
  const session = navigator.mediaSession;
  audio.volume = 0.3;
  audio.preload = "none";
  const button = document.getElementById("sound-toggle");
  let muted = false;
  let started = false;
  let playing = false;
  let queue = [];
  let previous;
  const failed = new Set();
  try { muted = localStorage.getItem("breathe-muted") === "true"; } catch {}

  function nextTrack() {
    if (!queue.length) {
      queue = tracks.filter(track => !failed.has(track));
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      if (queue.length > 1 && queue.at(-1) === previous) {
        [queue[0], queue[queue.length - 1]] = [queue.at(-1), queue[0]];
      }
    }
    const track = queue.pop();
    if (!track) return false;
    previous = track;
    audio.src = "assets/mp3/" + track;
    const title = track.replace(/\.mp3$/, "").replace(/-/g, " ");
    document.getElementById("music-track").textContent = title;
    if (session && typeof MediaMetadata !== "undefined") {
      session.metadata = new MediaMetadata({ title, album: "Breathe", artwork: [
        { src: new URL("assets/icon-512.png", document.baseURI).href, sizes: "512x512", type: "image/png" }
      ] });
    }
    return true;
  }

  async function play() {
    if (!started || muted || playing) return;
    if (!audio.getAttribute("src") && !nextTrack()) return;
    playing = true;
    try { await audio.play(); } catch {}
    finally {
      playing = false;
      if (muted) audio.pause();
    }
  }

  function refresh() {
    button.textContent = muted ? "🔇" : "🔊";
    const labels = {
      fr: ["Couper le son", "Activer le son"],
      en: ["Mute sound", "Enable sound"],
      ja: ["消音", "音をオンにする"],
      es: ["Silenciar", "Activar sonido"],
      pt: ["Silenciar", "Ativar som"]
    };
    const label = (labels[document.documentElement.lang] || labels.fr)[muted ? 1 : 0];
    button.setAttribute("aria-label", label);
    button.title = label;
    button.setAttribute("aria-pressed", String(muted));
    GameSound.setMuted(muted);
    const playerLabels = {
      fr: ["Musique", "Lecteur de musique", "Morceau suivant"],
      en: ["Music", "Music player", "Next track"],
      ja: ["音楽", "音楽プレーヤー", "次の曲"],
      es: ["Música", "Reproductor de música", "Siguiente canción"],
      pt: ["Música", "Reprodutor de música", "Próxima faixa"]
    };
    const text = playerLabels[document.documentElement.lang] || playerLabels.fr;
    document.getElementById("music-label").textContent = text[0];
    audio.setAttribute("aria-label", text[1]);
    document.getElementById("music-next").textContent = text[2];
  }

  button.addEventListener("click", () => {
    muted = !muted;
    started = true;
    try { localStorage.setItem("breathe-muted", String(muted)); } catch {}
    refresh();
    if (muted) audio.pause();
    else { GameSound.unlock(); void play(); }
  });
  function start(event) {
    if (started || event.target.closest("#sound-toggle, #music-player")) return;
    started = true;
    void play();
  }
  document.addEventListener("pointerdown", start);
  document.addEventListener("keydown", start);
  audio.addEventListener("ended", () => { if (nextTrack()) void play(); });
  audio.addEventListener("error", () => {
    failed.add(previous);
    queue = queue.filter(track => !failed.has(track));
    if (nextTrack()) setTimeout(() => void play(), 0);
  });
  function resume() {
    started = true;
    muted = false;
    try { localStorage.setItem("breathe-muted", "false"); } catch {}
    refresh();
    void play();
  }
  function skip() {
    started = true;
    if (nextTrack()) void play();
  }
  document.getElementById("music-next").addEventListener("click", skip);
  // Keep the HTML media element running when the screen locks. Game animation
  // and synthesized effects have their own visibility lifecycle.
  audio.addEventListener("play", () => {
    started = true;
    if (muted) { muted = false; refresh();
      try { localStorage.setItem("breathe-muted", "false"); } catch {}
    }
    if (session) session.playbackState = "playing";
  });
  audio.addEventListener("pause", () => { if (session) session.playbackState = "paused"; });
  audio.addEventListener("loadedmetadata", updatePosition);
  audio.addEventListener("timeupdate", updatePosition);
  function updatePosition() {
    if (session && session.setPositionState && Number.isFinite(audio.duration) && audio.duration > 0) {
      try { session.setPositionState({ duration: audio.duration, playbackRate: audio.playbackRate,
        position: Math.min(audio.currentTime, audio.duration) }); } catch {}
    }
  }
  if (session) {
    const actions = { play: resume, pause: () => audio.pause(), nexttrack: skip,
      previoustrack: () => { audio.currentTime = 0; updatePosition(); },
      seekto: event => { if (Number.isFinite(audio.duration)) {
        audio.currentTime = Math.max(0, Math.min(event.seekTime, audio.duration)); updatePosition();
      } }
    };
    for (const [action, handler] of Object.entries(actions)) {
      try { session.setActionHandler(action, handler); } catch {}
    }
  }
  // Optional on browsers exposing an audio session (notably mobile Safari).
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  nextTrack();
  refresh();
})();
