import deckyPlugin from "@decky/rollup";
import { readFileSync } from "node:fs";

const config = deckyPlugin();
config.output.sourcemap = false;
config.plugins.unshift({
  name: "deckytide-css",
  load(id) {
    if (id.endsWith("/home.css"))
      return "export default " + JSON.stringify(readFileSync(id, "utf8"));
  },
});
export default config;
