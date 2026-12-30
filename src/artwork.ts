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

// Pick a single Steam asset. An older image can finish loading after focus
// has moved, and the banner can contain several outgoing or preloaded covers.
function pick(
  banner: HTMLElement,
  images: HTMLCollectionOf<HTMLImageElement>,
  selected: string | undefined,
  preload: string,
) {
  let best = 0;
  let result: { node: Element; image: boolean; src: string } | undefined;
  function consider(node: Element, src: string, image: boolean) {
    const id = assetId(src) || elementId(node);
    if (selected && id && selected !== id) return;
    if (
      node.closest(preload) ||
      node.closest("[hidden],[data-deckytide-broken]")
    )
      return;
    const match = !!selected && id === selected;
    let visible = !node.closest(
      '[class*="gamepadhomerecentgames_OffScreen"],.NXfsmc--N-U-',
    );
    for (
      let n = node as HTMLElement | null;
      n && n !== banner;
      n = n.parentElement
    ) {
      if (
        n.style.opacity === "0" ||
        n.style.display === "none" ||
        n.style.visibility === "hidden"
      )
        visible = false;
    }
    if (!visible && !match) return;
    const score = (match ? 4 : 0) + (visible ? 2 : 0) + (image ? 1 : 0);
    if (score > best) {
      best = score;
      result = { node, image, src };
    }
  }
  // The live collection follows Steam's recycled image nodes. Most
  // selections finish here without a CSS query or an inline URL copy.
  for (const img of images) {
    if (
      !img.complete ||
      !img.naturalWidth ||
      (!img.hasAttribute("src") && !img.hasAttribute("srcset"))
    )
      continue;
    const src = img.currentSrc || img.src;
    if (src) consider(img, src, true);
    if (best === 7 || (!selected && best === 3)) return result;
  }
  for (const node of banner.querySelectorAll<HTMLElement>(
    '[style*="background"]',
  )) {
    const bg = node.style.backgroundImage;
    if (bg?.startsWith("url(")) consider(node, bg, false);
  }
  const bg = banner.style.backgroundImage;
  if (bg?.startsWith("url(")) consider(banner, bg, false);
  return result;
}

export function bindArtwork(
  root: HTMLElement,
  dock: HTMLElement,
  row: HTMLElement | undefined,
  tabs: HTMLElement | undefined,
  hero: string,
  preload: string,
) {
  const doc = root.ownerDocument,
    view = doc.defaultView;
  const layer = doc.createElement("div");
  layer.id = "deckytide-art";
  layer.setAttribute("aria-hidden", "true");
  root.append(layer);
  let banner: HTMLElement | null = null;
  let images: HTMLCollectionOf<HTMLImageElement> | undefined;
  let native: Element | undefined;
  let parent: HTMLElement | null = null;
  let canUseNative = false;
  let background = "";
  let selected: string | undefined;
  let pending: Element | null = null;
  let frame = 0,
    height = 0;
  function measure() {
    const bounds = root.getBoundingClientRect();
    const h = root.offsetHeight;
    const scale = h ? bounds.height / h || 1 : 1;
    const edge =
      tabs?.getBoundingClientRect().top ?? dock.getBoundingClientRect().bottom;
    const next = Math.round(root.scrollTop + (edge - bounds.top) / scale);
    if (next > 0 && next !== height) {
      height = next;
      root.style.setProperty("--dtide-art-height", height + "px");
    }
  }

  function paint() {
    frame = 0;
    if (pending && row?.contains(pending)) selected = focusedId(pending, row);
    pending = null;
    const choice = banner && images && pick(banner, images, selected, preload);
    // A direct, absolutely positioned image can fill Home without reparenting
    // React nodes. Nested banners have Steam masks and clipping ancestors.
    const direct =
      canUseNative &&
      choice &&
      choice.node.parentElement === banner &&
      choice.image
        ? choice.node
        : undefined;
    if (native !== direct) {
      native?.removeAttribute("data-deckytide-current");
      native = direct;
      native?.setAttribute("data-deckytide-current", "");
    }
    // Keep the native geometry while waiting for the new game. No image
    // has the current marker in the gap, so only black is visible.
    const mode =
      direct ||
      (!choice && canUseNative && banner?.dataset.deckytideBanner === "native")
        ? "native"
        : "hidden";
    if (banner && banner.dataset.deckytideBanner !== mode) {
      banner.dataset.deckytideBanner = mode;
    }
    // Changing an inherited custom property on Home invalidates every feed
    // item. Only the decorative layer needs the cached URL in fallback mode.
    const next =
      direct || !choice
        ? ""
        : choice.image
          ? "url(" + JSON.stringify(choice.src) + ")"
          : choice.src;
    if (next !== background) {
      background = next;
      layer.style.backgroundImage = next;
    }
  }
  function queue() {
    if (frame) return;
    if (view?.requestAnimationFrame) frame = view.requestAnimationFrame(paint);
    else paint();
  }
  function focus(e: Event) {
    if (e.target === row) return;
    pending = e.target as Element;
    queue();
  }
  const selection = new MutationObserver((records) => {
    const active = doc.activeElement;
    for (const record of records) {
      const node = record.target as Element;
      if (node === row) continue;
      if (record.attributeName === "class") {
        if (!node.classList.contains("gpfocus")) continue;
        pending =
          active && row?.contains(active) && node.contains(active)
            ? active
            : node;
      } else if (
        active &&
        active !== row &&
        row?.contains(active) &&
        (node.contains(active) || active.contains(node))
      ) {
        pending = active;
      } else continue;
      queue();
    }
  });
  const changes = new MutationObserver(queue);
  const replace = new MutationObserver((records) => {
    if (!root.contains(layer)) root.append(layer);
    if (banner && banner.parentElement === parent && root.contains(banner))
      return;
    if (
      banner ||
      records.some((r) =>
        Array.from(r.addedNodes).some(
          (n) =>
            n.nodeType === 1 &&
            ((n as Element).matches(hero) ||
              (n as Element).querySelector(hero)),
        ),
      )
    )
      connect();
  });
  function detach() {
    changes.disconnect();
    replace.disconnect();
    native?.removeAttribute("data-deckytide-current");
    native = undefined;
    if (banner) {
      delete banner.dataset.deckytideBanner;
      for (const img of banner.querySelectorAll("[data-deckytide-broken]"))
        img.removeAttribute("data-deckytide-broken");
    }
  }
  function connect(found = root.querySelector<HTMLElement>(hero)) {
    detach();
    banner = found;
    parent = banner?.parentElement ?? null;
    images = banner?.getElementsByTagName("img");
    canUseNative =
      !!banner &&
      banner.parentElement === root &&
      view?.getComputedStyle(banner).position === "absolute";
    if (banner && images) {
      for (const img of images) {
        if (img.complete && !img.naturalWidth)
          img.setAttribute("data-deckytide-broken", "");
      }
      changes.observe(banner, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: [
          "src",
          "srcset",
          "hidden",
          "class",
          "style",
          ...appAttrs,
        ],
      });
      // Watch only the paths where Steam can remove the banner or layer.
      for (
        let node = banner.parentElement;
        node && node !== root;
        node = node.parentElement
      )
        replace.observe(node, { childList: true });
    }
    replace.observe(root, { childList: true, subtree: !banner });
    queue();
  }
  function imageEvent(e: Event) {
    const img = e.target as HTMLImageElement;
    if (img.tagName !== "IMG") return;
    if (!banner?.contains(img)) {
      if (banner && root.contains(banner)) return;
      const owner = img.closest<HTMLElement>(hero);
      if (!owner) return;
      connect(owner);
    }
    img.toggleAttribute("data-deckytide-broken", e.type === "error");
    queue();
  }
  const size = view?.ResizeObserver
    ? new view.ResizeObserver(measure)
    : undefined;
  for (const node of [root, row, dock, tabs]) if (node) size?.observe(node);
  root.addEventListener("load", imageEvent, true);
  root.addEventListener("error", imageEvent, true);
  view?.addEventListener("resize", measure);
  if (row) {
    row.addEventListener("focusin", focus);
    row.addEventListener("vgp_onfocus", focus);
    selection.observe(row, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class", ...appAttrs, "src"],
    });
    const active = doc.activeElement;
    pending =
      active && active !== row && row.contains(active)
        ? active
        : row.querySelector(".gpfocus");
  }
  connect();
  measure();
  return () => {
    selection.disconnect();
    row?.removeEventListener("focusin", focus);
    row?.removeEventListener("vgp_onfocus", focus);
    size?.disconnect();
    detach();
    if (frame) view?.cancelAnimationFrame(frame);
    view?.removeEventListener("resize", measure);
    root.removeEventListener("load", imageEvent, true);
    root.removeEventListener("error", imageEvent, true);
    layer.remove();
    root.style.removeProperty("--dtide-art-height");
  };
}
