// Sound effects made on the fly, plus the pronouncer.
(function () {
  let ctx;
  const note = (f, at, len, type = 'triangle', vol = 0.12) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
  };
  const FX = {
    right: s => { const b = 440 * 2 ** (Math.min(s, 12) / 12); note(b, 0, 0.12); note(b * 1.5, 0.09, 0.22); },
    wrong: () => { note(150, 0, 0.28, 'sawtooth', 0.06); note(112, 0.12, 0.34, 'sawtooth', 0.06); },
    buzz: () => note(230, 0, 0.18, 'square', 0.05),
    tick: () => note(900, 0, 0.04, 'square', 0.025),
    win: () => [0, 4, 7, 12].forEach((n, i) => note(392 * 2 ** (n / 12), i * 0.1, 0.3)),
  };
  window.Sound = {
    on: true, voice: false,
    play(name, x = 0) {
      if (!this.on) return;
      try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); FX[name](x); } catch { /* sound is optional */ }
    },
    say(text) {
      if (!this.voice || !window.speechSynthesis) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.95;
      speechSynthesis.speak(u);
    },
    hush() { if (window.speechSynthesis) speechSynthesis.cancel(); },
  };
})();
