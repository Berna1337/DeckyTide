import { bindArtwork } from "./artwork";
import { bindHome } from "./input";
import { Router, findClassModule } from "@decky/ui";
import { useSyncExternalStore } from "react";
import { getPrefs, subscribe, variables } from "./preferences";
import css from "./home.css";
import covers from "./covers.css";

type Page = { doc: Document; path?: string };
type Place = {
  root: HTMLElement;
  row?: HTMLElement;
  tabs?: HTMLElement;
  method: string;
};
type Mount = Place & {
  unbind: () => void;
  dock: HTMLElement;
  style: HTMLStyleElement;
  prefs: HTMLStyleElement;
  styledCovers?: boolean;
};
let mounted: Mount | undefined;
let message = "Starting";
let revision = 0;
let rescan = () => {};
const subscribers = new Set<() => void>();
function listen(fn: () => void) {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}
function publish(status: string) {
  if (message === status) return;
  message = status;
  subscribers.forEach((fn) => fn());
}
export const useStatus = () => useSyncExternalStore(listen, () => message);
export const useHost = () =>
  useSyncExternalStore(listen, () => mounted?.dock ?? null);
export const refresh = () => rescan();
export function dockError() {
  publish("Theme active · shortcut error");
}

export function page(): Page {
  try {
    const main =
      window.SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance ??
      Router?.WindowStore?.GamepadUIMainWindowInstance;
    const history = (
      main as { m_history?: { location?: { pathname?: string } } } | undefined
    )?.m_history;
    const doc = (main?.BrowserWindow ?? main?.m_BrowserWindow)?.document;
    return {
      doc: doc?.body ? doc : document,
      path: history?.location?.pathname,
    };
  } catch {
    return { doc: document };
  }
}
function selectors() {
  const moduleFor = (key: string) => {
    try {
      return findClassModule?.((m) => !!m[key]) || {};
    } catch {
      return {};
    }
  };
  const home = moduleFor("TabbedContent"),
    recent = moduleFor("RecentGamesInnerContainer");
  function add(base: string, value?: string) {
    const first = value?.split(" ")[0];
    return first && /^[a-zA-Z0-9_-]+$/.test(first)
      ? base + ',[class~="' + first + '"]'
      : base;
  }
  return {
    home: add(
      '[class*="gamepadhome_ScrollArea"],.DaA-L7ruhkI-',
      home.ScrollArea,
    ),
    recent: add(
      '[class*="RecentGamesInnerContainer"],._4Lb5ZR7PF1g-',
      recent.RecentGamesInnerContainer,
    ),
    tabs: add(
      '[class*="gamepadhome_TabbedContent"],.tnXUD5b4-eI-',
      home.TabbedContent,
    ),
    preload: add(
      '[class*="RecentGamesBackgroundImagePreload"],.MPzbSlU5BHs-',
      recent.RecentGamesBackgroundImagePreload,
    ),
    hero: add(
      '[class*="RecentGamesBackgroundContainer"],.Ii-H-52Dzjw-',
      recent.RecentGamesBackgroundContainer,
    ),
  };
}
type Selectors = ReturnType<typeof selectors>;
function branch(root: HTMLElement, child?: HTMLElement) {
  if (!child || child === root || !root.contains(child)) return;
  while (child.parentElement && child.parentElement !== root)
    child = child.parentElement;
  return child;
}
function locate({ doc, path }: Page, s: Selectors): Place | undefined {
  const onHome = !!path && /^\/library\/home(?:\/|$)/.test(path);
  if (path && path !== "/" && !onHome) return;
  const first = (
    q: string,
    where: Document | HTMLElement = doc,
  ): HTMLElement | undefined => {
    const candidates = [...where.querySelectorAll<HTMLElement>(q)].filter(
      (e) => !e.closest("[aria-hidden=true],[hidden]"),
    );
    return candidates.find((e) => e.getClientRects().length) ?? candidates[0];
  };
  let root = first(s.home);
  const recent = first(s.recent, root ?? doc);
  let tabs: HTMLElement | undefined = first(s.tabs, root ?? doc);
  const namedGrid =
    !recent && !root
      ? first('[aria-label*="recent games" i],[aria-label*="jogos recentes" i]')
      : undefined;
  const namedList =
    !root && !tabs
      ? [...doc.querySelectorAll<HTMLElement>('[role="tablist"]')].find(
          (el) =>
            /what.s new|novidades/i.test(el.textContent ?? "") &&
            /friends|amigos|recommended|recomendad/i.test(el.textContent ?? ""),
        )
      : undefined;
  if (!root && !recent && !tabs && !onHome && !(namedGrid && namedList)) return;
  // Only accept generic grids or tabs inside a confirmed Home view.
  const grid =
    recent ??
    namedGrid ??
    first('[class*="BasicGameCarousel_"],[role="grid"]', root ?? doc);
  const list = tabs ?? namedList ?? first('[role="tablist"]', root ?? doc);
  let method = "Home";
  if (!root) {
    const seed = recent ?? tabs ?? grid ?? list;
    if (!seed) return;
    for (
      let node = seed.parentElement;
      node && node !== doc.body;
      node = node.parentElement
    ) {
      if ((grid && !node.contains(grid)) || (list && !node.contains(list)))
        continue;
      if (grid && list && branch(node, grid) !== branch(node, list)) {
        root = node;
        break;
      }
      if (
        /^(auto|scroll)$/.test(
          doc.defaultView?.getComputedStyle(node).overflowY ?? "",
        )
      ) {
        root = node;
        break;
      }
    }
    method = "Layout";
  }
  if (!root) return;
  const row = recent ?? branch(root, grid);
  tabs = tabs ?? branch(root, list);
  if (tabs === row || (row && tabs?.contains(row))) tabs = undefined;
  return { root, row, tabs, method };
}

function clear() {
  if (!mounted) return;
  const { root, row, tabs, dock, style, prefs } = mounted;
  mounted.unbind();
  mounted = undefined;
  delete root.dataset.deckytideHome;
  row?.removeAttribute("data-deckytide-recent");
  row?.removeAttribute("data-deckytide-above");
  tabs?.removeAttribute("data-deckytide-tabs");
  dock.remove();
  style.remove();
  prefs.remove();
  publish("Detached");
}
function apply(m: Mount) {
  const p = getPrefs();
  const styled = p.coverStyle !== "Rounded only";
  if (m.styledCovers !== styled) {
    m.style.textContent = styled ? css + "\n" + covers : css;
    m.styledCovers = styled;
  }
  m.row?.toggleAttribute("data-deckytide-above", p.above);
  const rules = variables(p);
  if (m.prefs.textContent !== rules) m.prefs.textContent = rules;
}
// Crossing a section boundary changes the chrome. Moving between two
// covers should never invalidate selectors on the whole document.
function bindFocus(root: HTMLElement) {
  const { body, activeElement } = root.ownerDocument;
  const cover =
    '.appportrait_LibraryItemBox,[class*="appportrait_LibraryItemBox_"],._8yMpZzQWXLQ-';
  function set(target: Element | null) {
    body.toggleAttribute("data-deckytide-focused", !!target);
    root.toggleAttribute(
      "data-deckytide-cover-focus",
      !!target?.closest(cover),
    );
  }
  function focus(e: Event) {
    set(e.target as Element);
  }
  function leave(e: FocusEvent) {
    const next = e.relatedTarget as Element | null;
    if (!next?.nodeType || !root.contains(next)) set(null);
  }
  set(
    root.querySelector(".gpfocus") ??
      (root.contains(activeElement) ? activeElement : null),
  );
  root.addEventListener("focusin", focus, true);
  root.addEventListener("vgp_onfocus", focus, true);
  root.addEventListener("focusout", leave, true);
  return () => {
    root.removeEventListener("focusin", focus, true);
    root.removeEventListener("vgp_onfocus", focus, true);
    root.removeEventListener("focusout", leave, true);
    set(null);
  };
}
function mount(place: Place, s: Selectors) {
  const { root, row, tabs } = place;
  const doc = root.ownerDocument;
  const dock = doc.createElement("div"),
    style = doc.createElement("style"),
    prefs = doc.createElement("style");
  dock.id = "deckytide-dock";
  dock.dataset.generation = String(revision);
  style.id = "deckytide-theme";
  prefs.id = "deckytide-options";
  let releaseArt: () => void = () => {};
  const releaseFocus = bindFocus(root);
  const releaseInput = bindHome({ ...place, dock });
  mounted = {
    ...place,
    dock,
    style,
    prefs,
    unbind() {
      releaseFocus();
      releaseInput();
      releaseArt();
    },
  };
  root.dataset.deckytideHome = "";
  if (row) row.dataset.deckytideRecent = "";
  if (tabs) tabs.dataset.deckytideTabs = "";
  apply(mounted);
  doc.head.append(style, prefs);
  if (tabs) tabs.before(dock);
  else if (row) row.after(dock);
  else root.append(dock);
  releaseArt = bindArtwork(root, dock, row, tabs, s.hero, s.preload);
  publish(
    place.method +
      " active · " +
      (row ? "games" : "no games") +
      " · " +
      (tabs ? "tabs" : "no tabs") +
      " · " +
      revision,
  );
}

export function start() {
  let observed: Document | undefined;
  let pending = 0,
    stopped = false;
  let s = selectors();
  let path: string | undefined;
  function intact(m: Mount) {
    return (
      m.root.isConnected &&
      m.dock.isConnected &&
      m.style.isConnected &&
      m.prefs.isConnected &&
      (!m.row || m.row.isConnected) &&
      (!m.tabs || m.tabs.isConnected)
    );
  }
  const observer = new MutationObserver((records) => {
    if (pending || stopped) return;
    if (mounted && intact(mounted)) {
      if (mounted.row && mounted.tabs) return;
      // A late Home section matters, unrelated Steam notifications do not.
      const wanted = [!mounted.row && s.recent, !mounted.tabs && s.tabs]
        .filter(Boolean)
        .join(",");
      if (
        !records.some((r) =>
          Array.from(r.addedNodes).some(
            (n) =>
              n.nodeType === 1 &&
              ((n as Element).matches(wanted) ||
                (n as Element).querySelector(wanted)),
          ),
        )
      )
        return;
    }
    if (path && path !== "/" && !path.startsWith("/library/home")) return;
    pending = window.setTimeout(() => {
      pending = 0;
      scan();
    }, 140);
  });
  function watch(doc: Document) {
    observer.disconnect();
    observed = doc;
    if (path && path !== "/" && !path.startsWith("/library/home")) return;
    if (!mounted?.row || !mounted.tabs) {
      // Only watch for additions throughout the page while finding Home.
      observer.observe(doc.documentElement, { subtree: true, childList: true });
      return;
    }
    // Once mounted, a replacement must remove a node along one of these
    // paths. Skip churn inside the carousel, news feed and unrelated panels.
    const seen = new Set<Node>();
    for (const el of [mounted.dock, mounted.row, mounted.tabs, mounted.style]) {
      for (
        let node = el.parentNode;
        node && !seen.has(node);
        node = node.parentNode
      ) {
        seen.add(node);
        observer.observe(node, { childList: true });
      }
    }
  }
  function scan() {
    if (stopped) return;
    try {
      if (!getPrefs().enabled) {
        observer.disconnect();
        observed = undefined;
        clear();
        publish("Disabled");
        return;
      }
      const current = page();
      path = current.path;
      const place = locate(current, s);
      if (!place) {
        clear();
        watch(current.doc);
        publish(
          current.path &&
            current.path !== "/" &&
            !current.path.startsWith("/library/home")
            ? "Waiting for Home"
            : "Home not found · " +
                (current.doc === document ? "local" : "gamepad") +
                " · " +
                (current.path ? "route" : "no route") +
                " · " +
                revision,
        );
        return;
      }
      if (
        mounted &&
        mounted.root === place.root &&
        mounted.row === place.row &&
        mounted.tabs === place.tabs &&
        mounted.dock.isConnected &&
        mounted.style.isConnected &&
        mounted.prefs.isConnected
      ) {
        apply(mounted);
        watch(current.doc);
        return;
      }
      clear();
      mount(place, s);
      watch(current.doc);
    } catch (error) {
      clear();
      publish("Home scan failed · " + revision);
      console.error("[DeckyTide]", error);
    }
  }
  rescan = () => {
    revision++;
    clear();
    s = selectors();
    scan();
  };
  const unsubscribe = subscribe(() => {
    if (mounted && getPrefs().enabled && intact(mounted)) {
      apply(mounted);
      return;
    }
    scan();
  });
  // Steam can replace its entire gamepad window without a mutation in the old one.
  const timer = window.setInterval(() => {
    if (stopped || !getPrefs().enabled) return;
    const now = page();
    if (
      now.doc !== observed ||
      now.path !== path ||
      (mounted && !intact(mounted))
    )
      scan();
  }, 1200);
  scan();
  return () => {
    stopped = true;
    rescan = () => {};
    unsubscribe();
    observer.disconnect();
    window.clearInterval(timer);
    window.clearTimeout(pending);
    clear();
  };
}
