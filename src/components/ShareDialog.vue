<template>
  <mac-alert ref="alert" class="share" :message="message" @close="url = null">
    <input
      ref="field"
      class="share__link"
      :value="link"
      aria-label="Link"
      readonly
      spellcheck="false"
      @focus="$event.target.select()"
    />
    <template #buttons>
      <button type="button" class="mac-btn" @click="$emit('save')">
        Save as Text…
      </button>
      <button
        type="button"
        class="mac-btn"
        :disabled="status !== 'ready'"
        @click="copy"
      >
        {{ copied ? "Copied" : "Copy Link" }}
      </button>
    </template>
  </mac-alert>
</template>

<script>
import MacAlert from "./MacAlert.vue";

const MESSAGES = {
  making: () => "Making a link…",
  ready: name => `Anyone with this link can open “${name}”:`,
  failed: () => "Couldn't make a link. Try again in a minute."
};

// A song's link, ready the moment the dialog opens or as soon as the worker
// has stored it, with the song as a text file beside it
export default {
  name: "ShareDialog",
  emits: ["save"],
  components: { MacAlert },
  props: {
    name: { type: String, required: true }
  },
  data() {
    return { url: null, link: "", status: "making", copied: false };
  },
  computed: {
    message() {
      return MESSAGES[this.status](this.name);
    }
  },
  methods: {
    // `url` is the link, or a promise of it
    async open(url) {
      Object.assign(this, { url, link: "", status: "making", copied: false });
      this.$refs.alert.open();
      try {
        const link = await url;
        if (this.url === url) Object.assign(this, { link, status: "ready" });
      } catch {
        if (this.url === url) this.status = "failed";
      }
    },
    async copy() {
      try {
        await navigator.clipboard.writeText(this.link);
        this.copied = true;
      } catch {
        // The field is selected for a copy by hand
        this.$refs.field.focus();
      }
    }
  }
};
</script>

<style lang="scss">
@use "sass:string";
@use "../window" as *;

.alert.share {
  width: 36em;
}

.share__link {
  @include text-field;
  display: block;
  height: string.unquote("calc(1.6em / 0.9)");
  margin-bottom: string.unquote("calc(1.6em / 0.9)");
  padding: 0 string.unquote("calc(0.3em / 0.9)");
}
</style>
