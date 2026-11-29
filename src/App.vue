<template>
  <div id="app" :class="{ playing, mobile }">
    <header>
      <span v-if="mobile">
        Turn your device sideways to enjoy.
      </span>
    </header>
    <div ref="card" class="hypercard">
      <nav class="bar">
        <span class="bar__title">John_Henry_Sampler.stk</span>
      </nav>
      <div class="main">
        <h1 class="heading" :style="at(art.title.x, art.title.y)">
          <span>{{ art.title.text }}</span>
        </h1>
        <p class="intro">
          <span v-for="(line, i) in intro" :key="i">
            <span v-for="([text, kind], j) in line" :key="j" :class="kind">{{
              text
            }}</span>
          </span>
        </p>
        <svg class="symbols" aria-hidden="true">
          <symbol id="john-henry" viewBox="0 0 32 32">
            <path :d="art.icons.johnHenry" />
          </symbol>
        </svg>
        <template v-if="!info">
          <a
            v-for="song in art.songs"
            :key="song.name"
            class="btn btn--song"
            :class="{ 'btn--active': mobile && current === song.name }"
            :style="box(song)"
            @click="open(song.name)"
          >
            <svg class="icon" :style="at(song.icon.x, song.icon.y)">
              <use href="#john-henry" />
            </svg>
            <span class="name" :style="at(song.label.x, song.label.y)"
              ><span>{{ song.name }}</span></span
            >
          </a>
        </template>
        <template v-else>
          <div class="info" :style="box(art.info)">
            <p class="field">
              <span
                v-for="(line, i) in art.info.lines"
                :key="i"
                :style="{ paddingLeft: `${line.x / 9}em` }"
                >{{ line.text }}</span
              >
            </p>
          </div>
          <a class="btn btn--cool" :style="box(art.cool)" @click="info = false">
            <svg :viewBox="`0 0 ${art.cool.width} ${art.cool.height}`">
              <path class="cool__inside" :d="art.cool.interior" />
              <path :d="art.cool.frame" />
            </svg>
            <span>Cool</span>
          </a>
        </template>
        <a
          class="btn btn--home"
          :style="box(art.home)"
          href="https://www.theymightbegiants.com/john-henry"
          target="_blank"
          aria-label="John Henry at theymightbegiants.com"
        >
          <svg
            class="icon"
            viewBox="0 0 32 32"
            :style="at(art.home.icon.x, art.home.icon.y)"
          >
            <path :d="art.icons.house" />
          </svg>
        </a>
        <a class="btn btn--about" :style="box(art.about)" @click="info = true">
          <span
            v-for="word in art.about.words"
            :key="word.text"
            class="word"
            :style="at(word.x, word.y)"
            ><span>{{ word.text }}</span></span
          >
          <svg
            class="figure"
            :viewBox="`0 0 ${art.about.width} ${art.about.height}`"
          >
            <path :d="art.about.figure" />
          </svg>
        </a>
        <script-window
          v-if="song"
          :key="song.id"
          :song="song"
          :script.sync="scripts[song.name]"
          :player="player"
          @close="song = null"
        />
        <mac-alert ref="alert" :message="error" />
      </div>
    </div>
    <footer ref="footer">
      <label class="toggle">
        <input v-model="showScripts" type="checkbox" />
        Show scripts
      </label>
      <span
        >HTML5 Version by
        <a href="https://jonuleis.com/" target="_blank">Jon Uleis</a>. Code on
        <a
          href="https://github.com/JonUleis/john-henry-hypercard"
          target="_blank"
          >GitHub</a
        >. <br />
        Thanks
        <a href="http://mikebuffington.net/" target="_blank">Mike Buffington</a>
        and
        <a href="http://tmbg.bryceland.com/JHstack.php" target="_blank"
          >Bryce Hurst</a
        >.</span
      >
    </footer>
  </div>
</template>

<script>
import isMobile from "ismobilejs";
import MacAlert from "./components/MacAlert.vue";
import ScriptWindow from "./components/ScriptWindow.vue";
import Player from "./hypercard/player";
import art from "./hypercard/art.json";
import at from "./at";
import fit from "./fit";
import stack from "./hypercard/stack.json";
import snap from "./snap";

function stored(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    return;
  }
}

const songs = {};
stack.songs.forEach(song => (songs[song.name] = song));

// The card's painted introduction, line by line: bold runs, and two words the
// painting nudges a pixel off Times 12's spacing
const INTRO = [
  [["   "], ["They Might Be", "bold"]],
  [["Giants", "bold"], ["  has  just"]],
  [["completed a new album,"]],
  [["John Henry", "bold"], [", which"]],
  [["will be in the stores this"]],
  [["August, "], ["but you don't", "pull"]],
  [["have to wait until then to"]],
  [["experience the twenty"]],
  [["new songs ("], ["interpretive", "push"]],
  [["snippets in extremely"]],
  [["crappy lo-fidelity)"]],
  [["presented here for your"]],
  [["listening enjoyment!"]],
  [["   Just point and click on"]],
  [["a song title and hear a"]],
  [["tinny approximation of"]],
  [["their signature catchy"]],
  [["pop songs and glass-"]],
  [["shattering rock music!", "drop"]]
];

export default {
  name: "app",
  components: { MacAlert, ScriptWindow },
  data() {
    return {
      art: Object.freeze(art),
      intro: Object.freeze(INTRO),
      song: null,
      current: null,
      mobile: isMobile().any,
      error: "",
      showScripts: stored("showScripts") === "true",
      scripts: Object.fromEntries(stack.songs.map(s => [s.name, s.script])),
      info: false
    };
  },
  computed: {
    playing() {
      return this.current !== null;
    }
  },
  watch: {
    showScripts(show) {
      store("showScripts", show);
    }
  },
  created() {
    this.player = new Player();
  },
  mounted() {
    const pieces = [this.$refs.card, ...this.$refs.footer.children];
    const refit = () => {
      // Phones size the card to the screen instead; a crisp size would shrink it
      if (!this.mobile) fit(this.$refs.card);
      pieces.forEach(snap);
    };
    this.resized = new ResizeObserver(refit);
    [this.$el, ...pieces].forEach(el => this.resized.observe(el));
    // Moving to a screen with another pixel ratio resizes nothing
    const watchRatio = () => {
      this.ratio = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
      this.ratio.onchange = () => {
        refit();
        watchRatio();
      };
    };
    watchRatio();
  },
  beforeDestroy() {
    this.ratio.onchange = null;
    this.resized.disconnect();
  },
  methods: {
    at,
    box({ x, y, width, height }) {
      return {
        ...this.at(x, y),
        width: `${width / 10}em`,
        height: `${height / 10}em`
      };
    },
    open(name) {
      if (this.song) return;
      this.player.unlock();
      if (this.showScripts) {
        this.song = songs[name];
        return;
      }
      this.current = name;
      this.player.play(this.scripts[name], {
        onEnd: this.stopped,
        onError: error => {
          this.stopped();
          this.error = error.message;
          this.$refs.alert.open();
        }
      });
    },
    stopped() {
      this.current = null;
    }
  }
};
</script>

<style lang="scss">
@import "main.scss";
</style>
