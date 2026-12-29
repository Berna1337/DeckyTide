// Home can be cached or replaced by Steam during route transitions.
// Only insert a sibling before the Home tabs. Never reparent Steam's own nodes.
const home = '[class*="gamepadhome_ScrollArea"],.DaA-L7ruhkI-';
const recent = '[class*="RecentGamesInnerContainer"],._4Lb5ZR7PF1g-';
const tabs = '[class*="gamepadhome_TabbedContent"],.tnXUD5b4-eI-';
export function attach(onChange: (host: HTMLElement | null) => void) {
  let active:
    | {
        root: HTMLElement;
        row: HTMLElement;
        section: HTMLElement;
        dock: HTMLElement;
      }
    | undefined;
  function clear() {
    if (!active) return;
    const { root, row, section, dock } = active;
    delete root.dataset.deckytideHome;
    delete row.dataset.deckytideRecent;
    delete section.dataset.deckytideTabs;
    dock.remove();
    active = undefined;
  }
  function scan() {
    const roots = [...document.querySelectorAll<HTMLElement>(home)];
    const root =
      roots.find(
        (el) =>
          el.getClientRects().length && !el.closest('[aria-hidden="true"]'),
      ) ?? roots[0];
    const row = root?.querySelector<HTMLElement>(recent);
    const section = root?.querySelector<HTMLElement>(tabs);
    if (
      active &&
      active.root === root &&
      active.row === row &&
      active.section === section &&
      active.dock.isConnected
    )
      return;
    if (active) {
      clear();
      onChange(null);
    }
    if (
      !root ||
      !row ||
      !section ||
      !section.parentElement ||
      document.getElementById("deckytide-dock")
    )
      return;
    const dock = document.createElement("div");
    dock.id = "deckytide-dock";
    root.dataset.deckytideHome = "";
    row.dataset.deckytideRecent = "";
    section.dataset.deckytideTabs = "";
    section.before(dock);
    active = { root, row, section, dock };
    onChange(dock);
  }
  let pending = 0;
  const observer = new MutationObserver((records) => {
    if (pending) return;
    if (
      active?.dock.isConnected &&
      active.row.isConnected &&
      active.section.isConnected &&
      records.every((r) => active?.root.contains(r.target))
    )
      return;
    pending = window.setTimeout(() => {
      pending = 0;
      scan();
    }, 120);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  scan();
  return () => {
    observer.disconnect();
    window.clearTimeout(pending);
    clear();
  };
}
