<template>
  <div class="finder">
    <div ref="head" class="finder__head">
      <div class="finder__page" :style="width">
        <button
          v-for="(column, i) in columns"
          :key="column.key"
          class="finder__heading"
          :class="{
            'is-sorted': sort === column.key,
            'is-right': column.right
          }"
          :style="place(column, i)"
          @click="sort = column.key"
        >
          <span>{{ column.label }}</span>
        </button>
      </div>
    </div>

    <div class="finder__body">
      <div
        ref="list"
        class="finder__list"
        @scroll="$refs.head.scrollLeft = $refs.list.scrollLeft"
      >
        <ul
          class="finder__page"
          role="listbox"
          tabindex="0"
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          :aria-label="label"
          :style="width"
        >
          <li
            v-for="row in sorted"
            :key="row.key"
            role="option"
            :aria-selected="String(row.key === picked)"
            :class="{ 'is-picked': row.key === picked }"
            :title="row.title"
            @click="pick(row)"
          >
            <svg class="finder__icon" viewBox="0 0 16 16" aria-hidden="true">
              <path :d="row.icon" />
            </svg>
            <span
              v-for="(column, i) in columns"
              :key="column.key"
              class="finder__cell"
              :class="{
                finder__name: column.key === 'name',
                'is-right': column.right
              }"
              :style="place(column, i)"
              ><span>{{ row.cells[column.key] }}</span></span
            >
          </li>
        </ul>
      </div>
      <scroll-bar axis="y" :target="list" :step="step" />
    </div>

    <div class="finder__bottom">
      <scroll-bar axis="x" :target="list" :step="step" />
      <size-box />
    </div>
  </div>
</template>

<script>
import { at, unit } from "../mac";
import ScrollBar from "./ScrollBar.vue";
import SizeBox from "./SizeBox.vue";

const compare = (a, b) => {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0;
};

// The Finder's list view: a small icon, then a column for each detail, in Mac
// pixels from the list's left edge; numbers line up on their right. Each row
// brings its `cells` to show and its `sorts` to order by, most telling first;
// ties go by name. A click or an arrow key picks a row.
export default {
  name: "FinderList",
  components: { ScrollBar, SizeBox },
  props: {
    label: { type: String, required: true },
    columns: { type: Array, required: true },
    rows: { type: Array, required: true },
    order: { type: String, default: "name" }
  },
  data() {
    return { sort: this.order, picked: null, list: null, step: 16 };
  },
  computed: {
    // As wide as the columns, so the list scrolls sideways only to their end
    width() {
      const { x, w } = this.columns[this.columns.length - 1];
      return { minWidth: `${(x + w + 2) / 10}em` };
    },
    sorted() {
      const by = this.sort;
      return [...this.rows].sort(
        (a, b) =>
          compare(a.sorts[by], b.sorts[by]) ||
          compare(a.sorts.name, b.sorts.name)
      );
    }
  },
  mounted() {
    this.list = this.$refs.list;
    this.measure();
    this.resized = new ResizeObserver(this.measure);
    this.resized.observe(this.$refs.list);
  },
  beforeDestroy() {
    this.resized.disconnect();
  },
  methods: {
    // The last column takes whatever room a wider window gives
    place({ x, w }, i) {
      const last = i === this.columns.length - 1;
      return {
        ...at(x, 0),
        ...(last ? { right: "0.2em" } : { width: `${w / 10}em` })
      };
    },
    measure() {
      this.step = unit(this.$el) * 16;
    },
    pick(row) {
      this.picked = row.key;
      this.$emit("pick", row);
    },
    move(by) {
      const rows = this.sorted;
      const at = rows.findIndex(r => r.key === this.picked);
      const next = rows[Math.min(rows.length - 1, Math.max(0, at + by))];
      if (!next) return;
      this.pick(next);
      this.$nextTick(() =>
        this.$el
          .querySelector(".is-picked")
          .scrollIntoView({ block: "nearest" })
      );
    }
  }
};
</script>

<style lang="scss">
@import "../window";

.finder {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;

  // Column headings over a double rule, as the Finder draws them
  &__head {
    border-bottom: 0.1em solid;
    box-shadow: 0 0.2em 0 #fff, 0 0.3em 0 #000;
    flex: none;
    height: 1.8em;
    margin-bottom: 0.3em;
    overflow: hidden;
    position: relative;
  }

  &__page {
    list-style: none;
    margin: 0;
    padding: 0;
    position: relative;

    // The picked row's highlight is the only sign of focus the Finder shows
    &:focus {
      outline: none;
    }
  }

  // Positioned in Mac pixels, so the smaller type sits in a span inside
  &__heading,
  &__cell {
    position: absolute;
    top: 0.2em;

    > span {
      display: block;
      @include geneva-9;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &.is-right {
      text-align: right;
    }
  }

  &__heading {
    @extend %bare-button;
    text-align: left;
    top: 0.4em;

    > span {
      overflow: visible;
    }

    // The column the list is in order by, underlined two pixels below the line
    &.is-sorted span {
      text-decoration: underline;
      text-underline-offset: calc(0.2em / 0.9);
    }
  }

  &__body {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  &__list {
    flex: 1;
    overflow: scroll;
    scroll-snap-type: y mandatory;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }

    li {
      height: 1.6em;
      position: relative;
      scroll-snap-align: start;
    }
  }

  &__icon {
    display: block;
    height: 1.6em;
    left: 2em;
    position: absolute;
    shape-rendering: crispEdges;
    top: 0;
    width: 1.6em;
  }

  // The name's highlight runs only as far as the name
  &__name > span {
    display: inline-block;
    max-width: 100%;
  }

  .is-picked .finder__name span {
    background: #000;
    color: #fff;
  }

  &__bottom {
    display: flex;
    flex: none;
  }
}
</style>
