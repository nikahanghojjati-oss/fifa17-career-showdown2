// The soundtrack player · the owner's Audius playlist (js/homeScreensV10.js MEDIA.tracks), streamed the way
// the reference build visual/r9-audius-home-player did it: GET {apiBase}/tracks/{id}/stream into one <audio>.
// r87 (Nik 2026-11-01): Home no longer has its own music strip. This file owns the one <audio> and the playback state;
// the only controls are the phone MUSIC tab sheet and the desktop top-bar dock (js/musicDockV10.js), which redraw
// through subscribe().
// Nothing is requested until Play is pressed, and play() runs inside that tap, so the browser rule
// "sound needs a user tap" is met on desktop, Android and iPhone alike.
(function () {
  "use strict";
  if (window.HomeSoundtrack) return; // loaded once: a second copy would drop the playing <audio>
  let M = null, A = null, tracks = [], selectedKey = null;
  let audio = null, wantPlaying = false, failed = false;
  // r102 (app, Nik 2026-12-02 "none of the music plays"): api.audius.co/.../stream redirects every song to one node
  // (creatornode.audius.co) whose storage was down, so every song failed. After a stream error the player asks Audius
  // once for that song's own stream address and its mirror nodes (GET /tracks/{id}) and tries them in turn.
  let rescue = null; // { key, urls (null while asking), i } for the song now loading
  const listeners = [];

  const byKey = (k) => tracks.find((t) => t.key === k);
  const selected = () => byKey(selectedKey) || tracks[0];
  function streamUrl(t) {
    return `${A.apiBase}/tracks/${encodeURIComponent(t.audiusTrackId)}/stream?app_name=${encodeURIComponent(A.appName)}`;
  }

  function render() {
    listeners.forEach((fn) => { try { fn(); } catch (_) {} });
  }

  function ensureAudio() {
    if (audio) return audio;
    audio = document.createElement("audio");
    audio.className = "menuAudiusAudio";
    audio.preload = "none";
    audio.playsInline = true;
    audio.setAttribute("aria-hidden", "true");
    ["play", "playing", "pause", "waiting", "volumechange"].forEach((e) => audio.addEventListener(e, render));
    audio.addEventListener("ended", next);
    audio.addEventListener("error", onStreamError);
    // One long-lived <audio> on <body>, so the song keeps playing on every screen.
    audio.dataset.v10PersistentMedia = "home";
    document.body.appendChild(audio);
    return audio;
  }

  function giveUp() { rescue = null; failed = true; wantPlaying = false; render(); }

  // The song's own stream URL first, then the same path on each mirror node. Only https addresses are used.
  function rescueUrls(t) {
    const url = `${A.apiBase}/tracks/${encodeURIComponent(t.audiusTrackId)}?app_name=${encodeURIComponent(A.appName)}`;
    return window.fetch(url, { credentials: "omit", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const s = j && j.data && j.data.stream;
        if (!s || typeof s.url !== "string" || !/^https:\/\//.test(s.url)) return [];
        const u = new URL(s.url), out = [s.url];
        (Array.isArray(s.mirrors) ? s.mirrors : []).forEach((m) => {
          try { const o = new URL(m); if (o.protocol === "https:" && o.origin !== u.origin) out.push(o.origin + u.pathname + u.search); } catch (_) {}
        });
        return out;
      })
      .catch(() => []);
  }

  function useRescue(t) {
    const a = ensureAudio();
    failed = false;
    a.src = rescue.urls[rescue.i++];
    a.dataset.trackKey = t.key;
    const p = a.play();
    if (p && p.catch) p.catch((e) => { if (e && e.name === "NotAllowedError") { wantPlaying = false; render(); } });
    render();
  }

  function onStreamError() {
    if (!audio.getAttribute("src")) return;
    const t = selected();
    if (!wantPlaying || audio.dataset.trackKey !== t.key) { giveUp(); return; }
    if (rescue && rescue.key === t.key) {
      if (!rescue.urls) return; // still asking Audius
      if (rescue.i < rescue.urls.length) useRescue(t); else giveUp();
      return;
    }
    const mine = rescue = { key: t.key, urls: null, i: 0 };
    render();
    rescueUrls(t).then((urls) => {
      if (rescue !== mine) return; // another song or a fresh Play took over
      mine.urls = urls;
      if (!wantPlaying || selectedKey !== mine.key) { rescue = null; return; }
      if (urls.length) useRescue(t); else giveUp();
    });
  }

  function load(t) {
    const a = ensureAudio();
    failed = false; rescue = null;
    a.src = streamUrl(t);
    a.dataset.trackKey = t.key;
  }

  function play() {
    const a = ensureAudio();
    // r87 (app): after a failed stream, Play asks Audius again (a dead <audio> never retries by itself).
    if (a.dataset.trackKey !== selectedKey || failed || a.error) load(selected());
    wantPlaying = true; failed = false;
    const p = a.play();
    // A dead stream also fires "error" on the <audio>, which onStreamError handles (mirrors, then STREAM UNAVAILABLE).
    if (p && p.catch) p.catch((e) => { if (e && e.name === "NotAllowedError") { wantPlaying = false; render(); } });
    render();
  }

  function pause() { wantPlaying = false; if (audio) audio.pause(); render(); }

  // When a song ends the playlist rolls on, the way a game menu playlist does.
  function next() {
    const i = tracks.indexOf(selected());
    selectedKey = tracks[(i + 1) % tracks.length].key;
    play();
  }

  function choose(key) {
    if (!byKey(key)) return;
    if (key === selectedKey) { render(); return; }
    selectedKey = key;
    if (wantPlaying) play();
    else { if (audio) { audio.pause(); audio.removeAttribute("src"); audio.dataset.trackKey = ""; audio.load(); } failed = false; render(); }
  }

  // Runs once the app has started (js/homeScreensV10.js), whatever screen it opens on. A second call keeps the chosen song
  // (Song 2 only the first time).
  function init(media) {
    M = media; A = media.audius; tracks = media.tracks.slice();
    if (!byKey(selectedKey)) selectedKey = media.defaultTrack;
    render();
  }

  window.HomeSoundtrack = {
    init,
    toggle: () => { if (M) (wantPlaying ? pause() : play()); },
    pause: () => { if (M && wantPlaying) pause(); },
    mute: () => { if (audio) { audio.muted = !audio.muted; render(); } },
    choose: (key) => { if (M) choose(key); },
    tracks: () => tracks.slice(),
    current: () => (M ? selected() : null),
    subscribe: (fn) => { if (typeof fn === "function") listeners.push(fn); },
    state: () => ({ selected: selectedKey, wantPlaying, failed, playing: !!audio && !audio.paused, muted: !!audio && audio.muted, src: audio ? audio.currentSrc || audio.src : null })
  };
})();
