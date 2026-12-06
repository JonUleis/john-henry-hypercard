<template>
  <div id="app" :class="{ playing, mobile }">
    <header>
      <span v-if="mobile"> Turn your device sideways to enjoy. </span>
    </header>
    <icon-column v-if="!mobile" ref="icons" :icons="icons" />
    <div ref="stage" class="stage">
      <icon-column
        v-if="mobile"
        ref="icons"
        class="desktop--stage"
        :icons="icons"
      />
      <mac-window
        class="hypercard"
        v-model:rect="card"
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
        v-model:rect="editor"
        resizable
        :min="$options.editorMin"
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
        v-model:rect="samples"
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
        v-model:rect="readMe"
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
        v-model:rect="instructions"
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
import { markRaw } from "vue";
import IconColumn from "./components/IconColumn.vue";
import InstructionsWindow from "./components/InstructionsWindow.vue";
import MacAlert from "./components/MacAlert.vue";
import MacWindow from "./components/MacWindow.vue";
import ReadMeWindow from "./components/ReadMeWindow.vue";
import SamplesWindow from "./components/SamplesWindow.vue";
import ScriptWindow from "./components/ScriptWindow.vue";
import Player from "./hypercard/player";
import { format } from "./hypercard/hypertalk";
import art from "./hypercard/art.json";
import { at, box } from "./mac";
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
import { SHARED, open as openShared, unshare } from "./share";

// Kept raw, so a song the editor holds is still the one here, and indented
// as the editor shows it, so the card plays the very text the editor lights
const stock = {};
stack.songs.forEach(
  song => (stock[song.name] = markRaw({ ...song, script: format(song.script) }))
);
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

// The song menu's commands, after its songs
const NEW = "new";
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
  editorMin: ScriptWindow.smallest,
  // The desktop's icons, top to bottom, and the window each opens
  desktop: [
    { icon: "readMe", label: "Read Me", window: "readMe" },
    { icon: "scriptEditor", label: "Script Editor", window: "editor" },
    { icon: "samples", label: "Samples", window: "samples" },
    { icon: "instructions", label: "Instructions", window: "instructions" }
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
      // The desktop's icons, which the card mustn't cover; on phones they turn
      // with the card on the stage instead
      iconColumn: null,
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
    // shared song while it's open, then New and Import…, as classic pop-ups
    // ended in an "Other…"
    library() {
      const album = ALBUM.map((song, i) => ({
        label: `${i + 1}. ${song.name}`,
        value: song
      }));
      const mine = songs.list.map(song => ({
        label: song.name,
        value: song
      }));
      const visiting =
        this.song && this.song.shared && !owns(this.song)
          ? [{ label: this.song.name, value: this.song }]
          : [];
      const commands = [
        { label: "New", value: NEW },
        { label: "Import…", value: IMPORT }
      ];
      return [album, mine, visiting, commands]
        .filter(group => group.length)
        .flatMap((group, i) => (i ? [null, ...group] : group));
    },
    icons() {
      return this.$options.desktop.map(item => ({
        ...item,
        key: item.label,
        open: () => this.openWindow(item.window)
      }));
    }
  },
  created() {
    this.player = new Player();
  },
  mounted() {
    this.iconColumn = this.$refs.icons.$el;
    const pieces = [this.$refs.stage, ...this.$refs.footer.children];
    // An icon's name an odd number of pixels wide, centered, lands between two,
    // and it changes width as its font loads
    const names = [...this.$el.querySelectorAll(".desktop-icon span")];
    // However many lines the credits wrap to, for the phone held sideways that
    // turns them along the right edge; set before the first layout the
    // windows place themselves by
    const credits = () =>
      this.$el.style.setProperty(
        "--credits",
        `${this.$refs.footer.offsetHeight}px`
      );
    credits();
    const refit = () => {
      credits();
      // Phones size the card to the screen instead; a crisp size would shrink it
      if (!this.mobile) fit(this.$el);
      [...pieces, ...names].forEach(snap);
    };
    this.resized = new ResizeObserver(refit);
    [this.$el, ...pieces, ...names].forEach(el => this.resized.observe(el));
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
  beforeUnmount() {
    this.ratio.onchange = null;
    this.resized.disconnect();
  },
  methods: {
    at,
    box,
    alert(message) {
      this.error = message;
      this.$refs.alert.open();
    },
    open(name) {
      this.player.unlock();
      this.player.play(stock[name].script, {
        onEnd: this.stopped,
        onError: error => {
          this.stopped();
          this.alert(error.message);
        }
      });
      // After the player has ended whatever it was playing
      this.current = name;
    },
    // A sample plays at its own pitch, cutting off whatever else is playing
    playSample(name) {
      this.player.unlock();
      this.player.play(`on mouseUp\n  play ${name}\nend mouseUp`, {
        onError: error => this.alert(error.message)
      });
    },
    // The editor opens on the song the card is playing, or else the one it
    // last showed, or the album's first track, as HyperCard opened straight
    // onto a script
    openWindow(name) {
      if (name === "editor" && !this.isOpen(name)) {
        this.openSong(
          (this.current && stock[this.current]) ||
            this.song ||
            recall() ||
            ALBUM[0]
        );
      } else {
        this.front(name);
      }
    },
    pick(value) {
      if (value === NEW) this.fresh();
      else if (value === IMPORT) this.$refs.file.click();
      else this.show(value);
    },
    // Any text file is a script; its name, less the extension, is the song's
    async importFile(e) {
      const [file] = e.target.files;
      e.target.value = "";
      if (!file) return;
      const refuse = () =>
        this.alert(
          `"${file.name}" is longer than the ${MAX_SCRIPT.toLocaleString("en-US")} characters a song can hold.`
        );
      // UTF-8 takes at most 3 bytes for each character counted here
      if (file.size > 3 * MAX_SCRIPT) return refuse();
      const script = (await file.text())
        .replace(/^\uFEFF/, "")
        .replace(/\r\n?/g, "\n");
      if (script.length > MAX_SCRIPT) return refuse();
      const name = file.name.replace(/\.[^.]*$/, "").trim() || "untitled";
      this.openSong(add(name, script));
    },
    // A link to a shared song opens it in the editor; one you shared opens
    // as yours
    async openLink() {
      const path = location.pathname.split("/").filter(Boolean).pop();
      if (!SHARED.test(path)) return;
      const yours = songs.list.find(s => s.shared && s.shared.id === path);
      try {
        this.openSong(yours || (await openShared(path)));
      } catch {
        this.alert("That shared song couldn't be opened.");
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
@use "main";
</style>
