import deckyPlugin from "@decky/rollup";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const config = deckyPlugin();
config.output.sourcemap = false;
// Keep all masks in the JS module. No CSS Loader server or network is needed.
config.plugins.unshift({
  name: "deckytide-css",
  load(id) {
    if (!id.endsWith("/home.css")) return;
    const css = readFileSync(id, "utf8").replace(
      /url\("(waves\/\w+\.svg)"\)/g,
      (_, file) => {
        const path = join(dirname(id), file);
        this.addWatchFile(path);
        return (
          'url("data:image/svg+xml;base64,' +
          readFileSync(path).toString("base64") +
          '")'
        );
      },
    );
    return "export default " + JSON.stringify(css);
  },
});
export default config;
