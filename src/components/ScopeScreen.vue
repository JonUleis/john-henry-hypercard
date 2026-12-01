<template>
  <div class="scope-screen">
    <canvas ref="screen" class="scope-screen__canvas" aria-hidden="true" />
  </div>
</template>

<script>
import { clamp, unit } from "../mac";

// The time across the screen; long enough for a few cycles of a low note
const SPAN = 0.02;

// A one-bit trace of the sound leaving the synthesizer, a pixel per Mac pixel:
// each column runs from the lowest to the highest sample it covers, held still
// on a rising zero crossing as a scope's trigger holds a wave
export default {
  name: "ScopeScreen",
  props: {
    player: { type: Object, required: true }
  },
  mounted() {
    this.measure();
    this.resized = new ResizeObserver(this.measure);
    this.resized.observe(this.$el);
    this.frame = requestAnimationFrame(this.draw);
  },
  beforeUnmount() {
    this.resized.disconnect();
    cancelAnimationFrame(this.frame);
  },
  methods: {
    measure() {
      const k = unit(this.$el);
      const canvas = this.$refs.screen;
      canvas.width = Math.max(1, Math.floor(this.$el.clientWidth / k));
      canvas.height = Math.max(1, Math.floor(this.$el.clientHeight / k));
      // Whole Mac pixels, so each covers the same device pixels
      canvas.style.width = `${canvas.width / 10}em`;
      canvas.style.height = `${canvas.height / 10}em`;
      this.image = null;
    },
    draw() {
      this.frame = requestAnimationFrame(this.draw);
      const canvas = this.$refs.screen;
      const { width: w, height: h } = canvas;
      const context = canvas.getContext("2d");
      if (!this.image) {
        this.image = context.createImageData(w, h);
        this.pixels = new Uint32Array(this.image.data.buffer);
      }
      const pixels = this.pixels;
      pixels.fill(0xffffffff);
      const dot = (x, y) => (pixels[y * w + x] = 0xff000000);
      const mid = h >> 1;
      // The graticule's dotted lines, as the Menu Manager dotted its rules
      for (let x = 0; x < w; x += 2) dot(x, mid);
      for (let d = 1; d < 8; d++) {
        const x = Math.round((d * w) / 8);
        for (let y = 0; y < h; y += 4) dot(x, y);
      }
      const analyser = this.player.analyser;
      if (analyser) {
        if (!this.samples || this.samples.length !== analyser.fftSize) {
          this.samples = new Float32Array(analyser.fftSize);
        }
        const samples = this.samples;
        analyser.getFloatTimeDomainData(samples);
        const { currentTime, sampleRate } = analyser.context;
        const span = Math.round(sampleRate * SPAN);
        // The samples end at what was just rendered; the trace ends at what is
        // heard, as the highlights do
        const lag = Math.round(
          (currentTime - this.player.audibleTime()) * sampleRate
        );
        let start = Math.max(0, samples.length - 1 - span - Math.max(0, lag));
        // Held on the latest rising crossing within a span of that
        for (let i = start, end = Math.max(1, start - span); i >= end; i--) {
          if (samples[i - 1] < 0 && samples[i] >= 0) {
            start = i;
            break;
          }
        }
        const scale = mid - 1;
        const row = v => clamp(Math.round(mid - v * scale), 0, h - 1);
        let last = row(samples[start]);
        for (let x = 0; x < w; x++) {
          const from = start + Math.floor((x * span) / w);
          const to = start + Math.floor(((x + 1) * span) / w);
          let low = last;
          let high = last;
          for (let i = from; i <= to; i++) {
            const y = row(samples[i]);
            if (y < low) low = y;
            if (y > high) high = y;
          }
          for (let y = low; y <= high; y++) dot(x, y);
          last = row(samples[to]);
        }
      } else {
        for (let x = 0; x < w; x++) dot(x, mid);
      }
      context.putImageData(this.image, 0, 0);
    }
  }
};
</script>

<style lang="scss">
.scope-screen {
  position: relative;

  &__canvas {
    display: block;
    position: absolute;
  }
}
</style>
