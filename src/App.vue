<template>
  <div id="app" :class="{ playing, mobile }">
    <header>
      <span v-if="mobile">
        Turn your device sideways to enjoy.
      </span>
    </header>
    <icon-column v-if="!mobile" ref="icons" :icons="icons" />
    <div ref="stage" class="stage">
      <icon-column v-if="mobile" class="desktop--stage" :icons="icons" />
      <mac-window
        class="hypercard"
        :rect.sync="card"
        :closable="false"
        :zoomable="false"
        :clear="iconColumn"
        :style="{ zIndex: depth('card') }"
        :active="atFront('card')"
        @front="front('card')"
      >
        <template #title>
          <span class="hypercard__title">John_Henry_Sampler.stk</span>
        </template>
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
            <a
              class="btn btn--cool"
              :style="box(art.cool)"
              @click="info = false"
            >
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
          <a
            class="btn btn--about"
            :style="box(art.about)"
            @click="info = true"
          >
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
          <mac-alert ref="alert" :message="error" />
        </div>
      </mac-window>
      <mac-window
        v-if="isOpen('editor')"
        :title="editorTitle"
        :rect.sync="editor"
        resizable
        :min="$options.components.ScriptWindow.smallest"
        :style="{ zIndex: depth('editor') }"
        :active="atFront('editor')"
        @front="front('editor')"
        @close="close('editor')"
      >
        <script-window
          :key="take"
          :song="song"
          :library="library"
          :editable="owns(song)"
          :player="player"
          @choose="pick"
          @edit="update(song, { script: $event })"
          @rename="rename"
          @copy="show(add(`${song.name} copy`, $event))"
          @fresh="fresh"
          @remove="discard"
        />
      </mac-window>
      <mac-window
        v-if="isOpen('samples')"
        title="Samples"
        :rect.sync="samples"
        resizable
        :style="{ zIndex: depth('samples') }"
        :active="atFront('samples')"
        @front="front('samples')"
        @close="close('samples')"
      >
        <samples-window @play="playSample" />
      </mac-window>
      <mac-window
        v-if="isOpen('readMe')"
        title="Read Me"
        :rect.sync="readMe"
        resizable
        :style="{ zIndex: depth('readMe') }"
        :active="atFront('readMe')"
        @front="front('readMe')"
        @close="close('readMe')"
      >
        <read-me-window />
      </mac-window>
      <mac-window
        v-if="isOpen('instructions')"
        title="Instructions"
        :rect.sync="instructions"
        resizable
        :style="{ zIndex: depth('instructions') }"
        :active="atFront('instructions')"
        @front="front('instructions')"
        @close="close('instructions')"
      >
        <instructions-window />
      </mac-window>
      <input
        ref="file"
        type="file"
        accept=".txt,text/plain"
        hidden
        @change="importFile"
      />
    </div>
    <footer ref="footer">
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
import IconColumn from "./components/IconColumn.vue";
import InstructionsWindow from "./components/InstructionsWindow.vue";
import MacAlert from "./components/MacAlert.vue";
import MacWindow from "./components/MacWindow.vue";
import ReadMeWindow from "./components/ReadMeWindow.vue";
import SamplesWindow from "./components/SamplesWindow.vue";
import ScriptWindow from "./components/ScriptWindow.vue";
import Player from "./hypercard/player";
import art from "./hypercard/art.json";
import { at } from "./mac";
import fit from "./fit";
import stack from "./hypercard/stack.json";
import snap from "./snap";
import songs, {
  MAX_SCRIPT,
  add,
  owns,
  recall,
  remember,
  remove,
  taken,
  update
} from "./songs";
import { SHARED, open as openShared, slug, unshare } from "./share";

const stock = {};
stack.songs.forEach(song => (stock[song.name] = song));
// The stack's songs in the album's running order; Nyquil Driver came out as
// AKA Driver
const ALBUM = [
  "Subliminal",
  "Snail Shell",
  "Sleeping in the Flowers",
  "Unrelated Thing",
  "Nyquil Driver",
  "I Should Be Allowed To Think",
  "Extra Savior-Faire",
  "Why Must I Be Sad",
  "Spy",
  "O, Do Not Forsake Me",
  "No One Knows My Plan",
  "Dirtbike",
  "Destination Moon",
  "A Self Called Nowhere",
  "Meet James Ensor",
  "Thermostat",
  "Window",
  "Out Of Jail",
  "Stomp Box",
  "The End of the Tour"
].map(name => stock[name]);

// The song menu's command, after its songs
const IMPORT = "import";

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
  components: {
    IconColumn,
    InstructionsWindow,
    MacAlert,
    MacWindow,
    ReadMeWindow,
    SamplesWindow,
    ScriptWindow
  },

  // A new song's script, ready for notes
  blank: "on mouseUp\n  play Acc tempo 120 c4q\nend mouseUp",
  // The desktop's icons, top to bottom, and what each opens
  desktop: [
    { icon: "readMe", label: "Read Me", open: "read" },
    { icon: "scriptEditor", label: "Script Editor", open: "edit" },
    { icon: "samples", label: "Samples", open: "listSamples" },
    { icon: "instructions", label: "Instructions", open: "instruct" }
  ],
  data() {
    return {
      art: Object.freeze(art),
      intro: Object.freeze(INTRO),
      song: null,
      current: null,
      mobile: isMobile().any,
      error: "",
      // A fresh editor for each song it opens
      take: 0,
      editor: { ...ScriptWindow.frame },
      samples: { ...SamplesWindow.frame },
      readMe: { ...ReadMeWindow.frame },
      instructions: { ...InstructionsWindow.frame },
      card: { x: 0, y: 0, w: 514, h: 362 },
      // The open windows, back to front
      order: ["card"],
      // The desktop's icons, which the card mustn't cover; on phones they sit
      // in the footer instead
      iconColumn: null,
      mine: songs,
      info: false
    };
  },
  computed: {
    playing() {
      return this.current !== null;
    },
    editorTitle() {
      const { id, name } = this.song;
      return stock[name] === this.song
        ? `Script of card button id ${id} = "${name}"`
        : `Script of "${name}"`;
    },
    // The editor's song menu: the album by track number, then yours, then a
    // shared song while it's open, then Import…, as classic pop-ups ended in
    // an "Other…"
    library() {
      const album = ALBUM.map((song, i) => ({
        label: `${i + 1}. ${song.name}`,
        value: song
      }));
      const mine = this.mine.list.map(song => ({
        label: song.name,
        value: song
      }));
      const visiting =
        this.song && this.song.shared && !owns(this.song)
          ? [{ label: this.song.name, value: this.song }]
          : [];
      const commands = [{ label: "Import…", value: IMPORT }];
      return [album, mine, visiting, commands]
        .filter(group => group.length)
        .flatMap((group, i) => (i ? [null, ...group] : group));
    },
    icons() {
      return this.$options.desktop.map(item => ({
        ...item,
        key: item.label,
        open: () => this[item.open]()
      }));
    }
  },
  created() {
    this.player = new Player();
  },
  mounted() {
    this.iconColumn = this.$refs.icons ? this.$refs.icons.$el : null;
    const pieces = [this.$refs.stage, ...this.$refs.footer.children];
    const refit = () => {
      // Phones size the card to the screen instead; a crisp size would shrink it
      if (!this.mobile) fit(this.$el);
      pieces.forEach(snap);
      this.$el.querySelectorAll(".desktop-icon span").forEach(snap);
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
    this.openLink();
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
      this.player.unlock();
      this.player.play(stock[name].script, {
        onEnd: this.stopped,
        onError: error => {
          this.stopped();
          this.error = error.message;
          this.$refs.alert.open();
        }
      });
      // After the player has ended whatever it was playing
      this.current = name;
    },
    read() {
      this.front("readMe");
    },
    instruct() {
      this.front("instructions");
    },
    listSamples() {
      this.front("samples");
    },
    // A sample plays at its own pitch, cutting off whatever else is playing
    playSample(name) {
      this.player.unlock();
      this.player.play(`on mouseUp\n  play ${name}\nend mouseUp`, {
        onError: error => {
          this.error = error.message;
          this.$refs.alert.open();
        }
      });
    },
    // It opens on the song it last showed, as HyperCard opened straight onto
    // a script
    edit() {
      if (this.isOpen("editor")) this.front("editor");
      else this.openSong(this.song || recall(stock) || stock["Snail Shell"]);
    },
    pick(value) {
      if (value === IMPORT) this.$refs.file.click();
      else this.show(value);
    },
    // Any text file is a script; its name, less the extension, is the song's
    async importFile(e) {
      const [file] = e.target.files;
      e.target.value = "";
      if (!file) return;
      const refuse = () => {
        this.error = `"${
          file.name
        }" is longer than the ${MAX_SCRIPT.toLocaleString(
          "en-US"
        )} characters a song can hold.`;
        this.$refs.alert.open();
      };
      // UTF-8 takes at most 3 bytes for each character counted here
      if (file.size > 3 * MAX_SCRIPT) return refuse();
      const script = (await file.text())
        .replace(/^\uFEFF/, "")
        .replace(/\r\n?/g, "\n");
      if (script.length > MAX_SCRIPT) return refuse();
      const name = file.name.replace(/\.[^.]*$/, "").trim() || "untitled";
      this.openSong(add(name, script));
    },
    // A link to one of the stack's songs, or to a shared one, opens it in
    // the editor; one you shared opens as yours
    async openLink() {
      let path;
      try {
        path = decodeURIComponent(location.pathname)
          .split("/")
          .filter(Boolean)
          .pop();
      } catch (e) {
        return;
      }
      const original = Object.values(stock).find(s => slug(s.name) === path);
      if (original) return this.openSong(original);
      if (!SHARED.test(path)) return;
      const yours = this.mine.list.find(s => s.shared && s.shared.id === path);
      try {
        this.openSong(yours || (await openShared(path)));
      } catch (e) {
        this.error = "That shared song couldn't be opened.";
        this.$refs.alert.open();
      }
    },
    openSong(song) {
      this.show(song);
      this.front("editor");
    },
    fresh() {
      this.openSong(add("untitled", this.$options.blank));
    },
    owns,
    add,
    update,
    // A song keeps its old name rather than none, or another song's
    rename(typed) {
      const name = typed.trim();
      if (name && !taken(name, this.song)) update(this.song, { name });
    },
    discard() {
      unshare(this.song);
      remove(this.song);
      this.song = null;
      this.close("editor");
    },
    show(song) {
      this.song = song;
      this.take++;
      remember(song);
    },
    front(name) {
      if (this.atFront(name)) return;
      this.order = [...this.order.filter(n => n !== name), name];
    },
    depth(name) {
      return this.order.indexOf(name) + 1;
    },
    atFront(name) {
      return this.order[this.order.length - 1] === name;
    },
    isOpen(name) {
      return this.order.includes(name);
    },
    // Leaves the window behind it in front
    close(name) {
      this.order = this.order.filter(n => n !== name);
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
