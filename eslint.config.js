import js from "@eslint/js";
import prettier from "eslint-plugin-prettier/recommended";
import vue from "eslint-plugin-vue";
import globals from "globals";

export default [
  { ignores: ["dist", "worker/.wrangler"] },
  js.configs.recommended,
  ...vue.configs["flat/essential"],
  prettier,
  { languageOptions: { globals: globals.browser } },
  {
    files: ["public/sound-manager.js"],
    languageOptions: { globals: globals.audioWorklet }
  },
  {
    files: ["worker/**"],
    languageOptions: {
      globals: { ...globals.worker, HTMLRewriter: "readonly" }
    }
  },
  { files: ["*.config.js"], languageOptions: { globals: globals.node } }
];
