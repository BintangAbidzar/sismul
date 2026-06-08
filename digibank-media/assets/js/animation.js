(() => {
  "use strict";

  let audioWaveFrame = null;
  let audioWaveRunning = false;
  let audioPulse = [440, 660, 880];

  function ensureOverlay() {
    let overlay = document.querySelector(".loading-overlay");
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.className = "loading-overlay";
    overlay.innerHTML = `
      <div class="banking-loader">
        <span class="banking-loader-icon"></span>
        <strong>Memuat DigiBank Media</strong>
        <span>Memproses session digital...</span>
      </div>
    `;
    document.body.appendChild(overlay);
    return overlay;
  }

  function showLoadingOverlay(text = "Memproses session digital...", duration = 1000, callback) {
    const overlay = ensureOverlay();
    const message = overlay.querySelector(".banking-loader span:last-child");
    if (message) message.textContent = text;
    overlay.classList.add("show");
    window.setTimeout(() => {
      overlay.classList.remove("show");
      if (callback) callback();
    }, duration);
  }

  function setupPageAnimations() {
    const selectors = [
      ".balance-card",
      ".quick-card",
      ".offer-card",
      ".promo-card",
      ".stat-card",
      ".panel",
      ".transaction-card",
      ".media-card",
      ".guide-content"
    ];
    document.querySelectorAll(selectors.join(",")).forEach((element, index) => {
      element.classList.add("motion-reveal");
      element.style.setProperty("--delay", `${Math.min(index * 45, 420)}ms`);
    });
  }

  function showTransferProcessing(done) {
    const existing = document.querySelector(".transfer-processing");
    if (existing) existing.remove();

    const panel = document.createElement("div");
    panel.className = "transfer-processing";
    panel.innerHTML = `
      <div class="transfer-processing-card">
        <div class="processing-wave">
          <span></span><span></span><span></span>
        </div>
        <strong>Memproses transaksi digital...</strong>
        <div class="processing-dots"><span></span><span></span><span></span></div>
        <div class="progress-track"><span></span></div>
      </div>
    `;
    document.body.appendChild(panel);
    requestAnimationFrame(() => panel.classList.add("show"));
    window.setTimeout(() => {
      panel.classList.remove("show");
      window.setTimeout(() => panel.remove(), 220);
      if (done) done();
    }, 1000);
  }

  function revealReceipt(selector = "#transferReceipt") {
    const receipt = document.querySelector(selector);
    if (!receipt) return;
    receipt.classList.add("receipt-animate");
  }

  function animateCompressionProgress(selector = "#compressionProgress", callback) {
    const bar = document.querySelector(selector);
    if (!bar) {
      if (callback) callback();
      return;
    }
    bar.classList.remove("complete");
    bar.style.width = "0%";
    let progress = 0;
    const tick = () => {
      progress = Math.min(100, progress + 5);
      bar.style.width = `${progress}%`;
      if (progress < 100) {
        requestAnimationFrame(tick);
      } else {
        bar.classList.add("complete");
        if (callback) callback();
      }
    };
    requestAnimationFrame(tick);
  }

  function pulseAudio(frequencies = []) {
    if (frequencies.length) audioPulse = frequencies;
    const canvas = document.getElementById("audioVisualizerCanvas");
    if (!canvas) return;
    startAudioVisualization("audioVisualizerCanvas");
  }

  function startAudioVisualization(canvasId = "audioVisualizerCanvas") {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    audioWaveRunning = true;
    let tick = 0;

    const draw = () => {
      if (!audioWaveRunning) return;
      const width = canvas.width = canvas.offsetWidth || 720;
      const height = canvas.height = canvas.offsetHeight || 260;
      ctx.clearRect(0, 0, width, height);
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, "#071b3a");
      bg.addColorStop(1, "#1d2b67");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      drawWave(ctx, width, height, tick);
      drawEqualizer(ctx, width, height, tick);
      drawSignalPulse(ctx, width, height, tick);

      tick += 0.055;
      audioWaveFrame = requestAnimationFrame(draw);
    };

    if (audioWaveFrame) cancelAnimationFrame(audioWaveFrame);
    draw();
  }

  function stopAudioVisualization() {
    audioWaveRunning = false;
    if (audioWaveFrame) cancelAnimationFrame(audioWaveFrame);
    audioWaveFrame = null;
  }

  function drawWave(ctx, width, height, tick) {
    ctx.beginPath();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    const frequency = (audioPulse[0] || 440) / 16000;
    for (let x = 0; x <= width; x += 3) {
      const y = height * 0.36 + Math.sin(x * frequency + tick * 8) * 28 + Math.sin(x * 0.03 + tick * 4) * 10;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function drawEqualizer(ctx, width, height, tick) {
    const bars = 28;
    const gap = 5;
    const barWidth = (width - gap * (bars + 1)) / bars;
    for (let i = 0; i < bars; i += 1) {
      const seed = audioPulse[i % audioPulse.length] || 600;
      const level = 0.35 + Math.abs(Math.sin(tick * 3 + i * 0.55 + seed * 0.002)) * 0.62;
      const barHeight = level * height * 0.34;
      const x = gap + i * (barWidth + gap);
      const y = height - 24 - barHeight;
      const gradient = ctx.createLinearGradient(0, y, 0, height);
      gradient.addColorStop(0, "#a78bfa");
      gradient.addColorStop(1, "#34d399");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, barWidth, barHeight);
    }
  }

  function drawSignalPulse(ctx, width, height, tick) {
    const centerX = width * 0.82;
    const centerY = height * 0.3;
    for (let i = 0; i < 3; i += 1) {
      const radius = 18 + ((tick * 42 + i * 32) % 96);
      ctx.beginPath();
      ctx.strokeStyle = `rgba(255,255,255,${0.38 - i * 0.08})`;
      ctx.lineWidth = 2;
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(centerX, centerY, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  document.addEventListener("DOMContentLoaded", setupPageAnimations);

  window.DigiBankAnimation = {
    showLoadingOverlay,
    setupPageAnimations,
    showTransferProcessing,
    revealReceipt,
    animateCompressionProgress,
    pulseAudio,
    startAudioVisualization,
    stopAudioVisualization
  };
})();
