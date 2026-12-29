const appAttrs = ["data-appid", "data-app-id", "data-ds-appid"];
function assetId(src: string) {
  return src.match(
    /(?:\/(?:apps?|librarycache|grid|rungameid|assets)\/|[?&]appid=)(\d+)(?=[_./?#&]|$)/i,
  )?.[1];
}
function elementId(node: Element) {
  return (
    appAttrs
      .map((k) => node.getAttribute(k))
      .find((v) => v && /^\d+$/.test(v)) ||
    assetId(node.getAttribute("href") || "")
  );
}
function focusedId(target: Element, row: Element) {
  // Search only inside one capsule. The carousel recycles its DOM slots.
  const tile =
    target.closest(
      '[class*="appportrait_LibraryItemBox"],._8yMpZzQWXLQ-,[role="gridcell"],button,[tabindex]',
    ) || target;
  for (let n: Element | null = target; n && n !== row; n = n.parentElement) {
    const id = elementId(n);
    if (id) return id;
  }
  if (tile !== row && row.contains(tile)) {
    for (const node of tile.querySelectorAll(
      "img,a,[data-appid],[data-app-id],[data-ds-appid]",
    )) {
      const id = elementId(node) || assetId(node.getAttribute("src") || "");
      if (id) return id;
    }
  }
  // Steam sometimes exposes the app only on the React component.
  const key = Object.keys(target).find((k) => k.startsWith("__reactFiber$"));
  let fiber = key && Reflect.get(target, key);
  for (
    let i = 0;
    fiber && i < 10 && fiber.stateNode !== row;
    i++, fiber = fiber.return
  ) {
    const p = fiber.memoizedProps;
    const id =
      p?.appid ?? p?.appId ?? p?.nAppID ?? p?.overview?.appid ?? p?.app?.appid;
    if (id && /^\d+$/.test(String(id))) return String(id);
  }
  return undefined;
}

// Reuse Steam's loaded hero above the tabs, independently of the size and masks
// of its original banner. Observe the banner and game selection, with no polling on scroll.
export function bindArtwork(
  root: HTMLElement,
  dock: HTMLElement,
  row: HTMLElement | undefined,
  tabs: HTMLElement | undefined,
  hero: string,
  preload: string,
) {
  const view = root.ownerDocument.defaultView;
  let current: Element | null = null;
  let url = "";
  function measure() {
    const bounds = root.getBoundingClientRect();
    const scale = root.offsetHeight
      ? bounds.height / root.offsetHeight || 1
      : 1;
    // Span the whole section, including the gap after the shortcut labels.
    const edge =
      tabs?.getBoundingClientRect().top ?? dock.getBoundingClientRect().bottom;
    const height = Math.round(root.scrollTop + (edge - bounds.top) / scale);
    if (height > 0) root.style.setProperty("--dtide-art-height", height + "px");
  }
  let selected: string | undefined;
  function select(target: Element | null) {
    if (!row || !target || target === row || !row.contains(target)) return;
    selected = focusedId(target, row);
    sync();
  }
  function focus(e: Event) {
    select(e.target as Element);
  }
  const selection = new MutationObserver((records) => {
    const active = root.ownerDocument.activeElement;
    if (active && row?.contains(active) && active !== row) select(active);
    else
      for (const record of records) {
        const node = record.target as Element;
        if (node.matches(".gpfocus")) select(node);
      }
  });
  function sync() {
    let next = "";
    let best = 0;
    function consider(node: Element, src: string, bg: string) {
      if (
        node.closest(preload) ||
        node.closest("[hidden],[data-deckytide-broken]")
      )
        return;
      const id = assetId(src) || elementId(node);
      if (selected && id && selected !== id) return;
      let visible = true;
      for (
        let n = node as HTMLElement | null;
        n && n !== current;
        n = n.parentElement
      ) {
        if (
          n.style.opacity === "0" ||
          n.style.display === "none" ||
          n.style.visibility === "hidden"
        )
          visible = false;
      }
      const match = !!selected && id === selected;
      if (!visible && !match) return;
      const score =
        (match ? 4 : 0) + (visible ? 2 : 0) + (node.tagName === "IMG" ? 1 : 0);
      if (score > best) {
        next = bg;
        best = score;
      }
    }
    if (current) {
      const images = current.querySelectorAll<HTMLImageElement>("img");
      for (const img of images) {
        if (!img.complete || !img.naturalWidth) continue;
        if (!img.getAttribute("src") && !img.getAttribute("srcset")) continue;
        const src = img.currentSrc || img.src;
        if (src) consider(img, src, "url(" + JSON.stringify(src) + ")");
      }
      for (const node of [
        current,
        ...current.querySelectorAll('[style*="background"]'),
      ]) {
        const bg = (node as HTMLElement).style?.backgroundImage;
        if (bg?.startsWith("url(")) consider(node, bg, bg);
      }
    }
    // Hide an outgoing native banner while the selected game loads.
    root.toggleAttribute("data-deckytide-waiting", !!selected && !next);
    if (next === url) return;
    url = next;
    root.toggleAttribute("data-deckytide-art", !!url);
    if (url) root.style.setProperty("--dtide-art", url);
    else root.style.removeProperty("--dtide-art");
  }
  const changes = new MutationObserver(sync);
  function connect() {
    const found = root.querySelector(hero);
    if (found === current) return;
    changes.disconnect();
    current = found;
    if (current)
      changes.observe(current, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["src", "srcset", "hidden", "class", "style"],
      });
    sync();
  }
  const replace = new MutationObserver((records) => {
    if (current?.isConnected && root.contains(current)) return;
    if (
      current ||
      records.some((record) =>
        Array.from(record.addedNodes).some(
          (n) =>
            n.nodeType === 1 &&
            ((n as Element).matches(hero) ||
              (n as Element).querySelector(hero)),
        ),
      )
    )
      connect();
  });
  const imageEvent = (e: Event) => {
    const target = e.target as Element;
    if (target.tagName !== "IMG" || !target.closest(hero)) return;
    connect();
    sync();
  };
  const size = view?.ResizeObserver
    ? new view.ResizeObserver(measure)
    : undefined;
  for (const node of [root, row, dock, tabs]) if (node) size?.observe(node);
  root.addEventListener("load", imageEvent, true);
  root.addEventListener("error", imageEvent, true);
  view?.addEventListener("resize", measure);
  replace.observe(root, { childList: true, subtree: true });
  if (row) {
    row.addEventListener("focusin", focus);
    row.addEventListener("vgp_onfocus", focus);
    selection.observe(row, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class", ...appAttrs, "src"],
    });
    const active = root.ownerDocument.activeElement;
    select(
      active && row.contains(active) ? active : row.querySelector(".gpfocus"),
    );
  }
  connect();
  measure();
  return () => {
    selection.disconnect();
    row?.removeEventListener("focusin", focus);
    row?.removeEventListener("vgp_onfocus", focus);
    root.removeAttribute("data-deckytide-waiting");
    size?.disconnect();
    changes.disconnect();
    replace.disconnect();
    view?.removeEventListener("resize", measure);
    root.removeEventListener("load", imageEvent, true);
    root.removeEventListener("error", imageEvent, true);
    root.removeAttribute("data-deckytide-art");
    root.style.removeProperty("--dtide-art");
    root.style.removeProperty("--dtide-art-height");
  };
}
