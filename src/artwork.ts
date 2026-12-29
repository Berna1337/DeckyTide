// Reuse Steam's loaded hero above the tabs, independently of the size and masks
// of its original banner. Observe the banner only, with no polling on scroll.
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
    // Ignore the focus scale transform. The icon's layout height is fixed,
    // so the artwork never jumps as the player moves between shortcuts.
    const icon = dock.querySelector<HTMLElement>(".tide-icon");
    const item = icon?.closest<HTMLElement>(".tide-item");
    const edge =
      item && icon?.offsetHeight
        ? item.getBoundingClientRect().top + icon.offsetHeight * scale
        : (tabs?.getBoundingClientRect().top ??
          dock.getBoundingClientRect().bottom);
    const height = Math.round(root.scrollTop + (edge - bounds.top) / scale);
    if (height > 0) root.style.setProperty("--dtide-art-height", height + "px");
  }
  function sync() {
    let next = "";
    if (current) {
      const images = current.querySelectorAll<HTMLImageElement>("img");
      for (const img of images) {
        if (
          !img.complete ||
          !img.naturalWidth ||
          img.closest(preload) ||
          img.closest("[hidden],[data-deckytide-broken]")
        )
          continue;
        if (!img.getAttribute("src") && !img.getAttribute("srcset")) continue;
        const src = img.currentSrc || img.src;
        if (src) next = "url(" + JSON.stringify(src) + ")";
      }
      if (!next) {
        // Some client versions put the image on an inline background instead.
        for (const node of [
          current,
          ...current.querySelectorAll('[style*="background"]'),
        ]) {
          if (node.closest(preload)) continue;
          const bg = (node as HTMLElement).style?.backgroundImage;
          if (bg?.startsWith("url(")) next = bg;
        }
      }
    }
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
  connect();
  measure();
  return () => {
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
