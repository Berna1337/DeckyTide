import { GamepadButton } from "@decky/ui";

type SteamNode = {
  m_element?: Element;
  BTakeFocus?: (source: number, direction: number) => boolean | void;
};
type Hook = { memoizedState?: { current?: SteamNode }; next?: Hook };
type Fiber = { return?: Fiber; memoizedState?: Hook };

// A portal shares Steam's document but isn't a sibling in its navigation tree.
// Resolve only the destination's own navigation ref on a vertical crossing.
function enter(button: HTMLElement, direction: number) {
  try {
    const key = Object.keys(button).find((k) => k.startsWith("__reactFiber$"));
    let fiber: Fiber | undefined = key ? Reflect.get(button, key) : undefined;
    for (let i = 0; fiber && i < 10; i++, fiber = fiber.return) {
      let hook: Hook | undefined = fiber.memoizedState;
      for (let j = 0; hook && j < 64; j++, hook = hook.next) {
        const nav = hook.memoizedState?.current;
        if (nav?.m_element === button && typeof nav.BTakeFocus === "function") {
          // Steam EFocusSource.APPLICATION
          if (nav.BTakeFocus(2, direction) !== false) return true;
        }
      }
    }
  } catch {
    /* Older clients may only support ordinary DOM focus. */
  }
  button.focus({ preventScroll: true });
  return button.ownerDocument.activeElement === button;
}

type Area = {
  root: HTMLElement;
  row?: HTMLElement;
  tabs?: HTMLElement;
  dock: HTMLElement;
};
export function bindHome({ root, row, tabs, dock }: Area) {
  const view = root.ownerDocument.defaultView;
  const up = GamepadButton?.DIR_UP ?? 9,
    down = GamepadButton?.DIR_DOWN ?? 10;
  let last: HTMLElement | undefined;
  let frame = 0;
  let previousTab: HTMLElement | null = null;
  let tabsTop: number | undefined;
  let gamesTop = 0;
  const tabSelector =
    '[role="tab"],.ClGEWqq4TSI-,.gamepadtabbedpage_Tab,[class*="gamepadtabbedpage_Tab_"]';
  // Only move the vertical Home scroller. Leave the carousel and feed alone.
  function scroller() {
    for (
      let el = dock.parentElement;
      el && el !== root;
      el = el.parentElement
    ) {
      if (
        (!row || el.contains(row)) &&
        el.scrollHeight > el.clientHeight &&
        /^(auto|scroll)$/.test(view?.getComputedStyle(el).overflowY ?? "")
      )
        return el;
    }
    return root;
  }
  function align(box: HTMLElement, top: number, target: HTMLElement) {
    if (frame) view?.cancelAnimationFrame?.(frame);
    const restore = () => {
      if (box.scrollTop !== top) box.scrollTop = top;
    };
    restore();
    // Steam may issue a late focus scroll. Cancel this correction on a new crossing.
    frame =
      view?.requestAnimationFrame?.(() => {
        frame = 0;
        if (
          target.isConnected &&
          (target.contains(root.ownerDocument.activeElement) ||
            target.classList.contains("gpfocus"))
        )
          restore();
      }) ?? 0;
  }
  function destination() {
    if (!tabs) return null;
    if (
      previousTab &&
      tabs.contains(previousTab) &&
      !previousTab.closest("[hidden],[aria-hidden=true]")
    )
      return previousTab;
    return (
      tabs.querySelector<HTMLElement>(
        '[role="tab"][aria-selected="true"],.PCyR5hQQwH4-,[class*="gamepadtabbedpage_Selected"]',
      ) ?? tabs.querySelector<HTMLElement>(tabSelector)
    );
  }
  function consume(e: Event, inner?: Event) {
    e.preventDefault();
    e.stopImmediatePropagation();
    inner?.preventDefault?.();
    inner?.stopPropagation?.();
  }
  function remember(e: Event) {
    const target = e.target as HTMLElement | null;
    const item = target?.closest<HTMLElement>(".tide-item");
    if (item && dock.contains(item)) last = item;
  }
  function cross(e: Event) {
    const detail = (e as CustomEvent<{ button: number; event?: Event }>).detail;
    const dir = detail?.button;
    const source = e.target as HTMLElement | null;
    if (
      !source?.closest ||
      !root.contains(source) ||
      (dir !== up && dir !== down) ||
      e.defaultPrevented
    )
      return;
    if (source.closest('[role="dialog"],[aria-modal="true"],[inert]')) return;
    if (dock.contains(source)) {
      if (dir !== down) return;
      const next = destination();
      if (!next) return;
      const box = scroller();
      const bounds = box.getBoundingClientRect();
      const zoom = box.offsetHeight ? bounds.height / box.offsetHeight || 1 : 1;
      const sectionTop =
        box.scrollTop +
        ((tabs ?? next).getBoundingClientRect().top - bounds.top) / zoom;
      const top =
        tabsTop !== undefined && tabsTop > gamesTop
          ? tabsTop
          : Math.max(0, sectionTop);
      if (!enter(next, dir)) return;
      consume(e, detail.event);
      align(box, top, next);
      return;
    }
    const fromRow =
      dir === down &&
      (row?.contains(source) ||
        (!row && source.closest('[role="grid"],[class*="BasicGameCarousel"]')));
    const tab = source.closest(
      '[role="tab"],[role="tablist"],.ClGEWqq4TSI-,[class*="gamepadtabbedpage_Tab_"],.JeCIcIztz4Q-',
    );
    const fromTabs =
      dir === up && tab && (!tabs || tabs.contains(tab) || tab.contains(tabs));
    if (!fromRow && !fromTabs) return;
    const next =
      last && dock.contains(last)
        ? last
        : dock.querySelector<HTMLElement>(".tide-item");
    if (!next?.isConnected) return;
    const box = scroller();
    if (fromRow) gamesTop = box.scrollTop;
    else {
      previousTab = source.closest<HTMLElement>(tabSelector) ?? source;
      tabsTop = box.scrollTop;
    }
    if (!enter(next, dir)) return;
    consume(e, detail.event);
    align(box, gamesTop, next);
  }
  view?.addEventListener("vgp_ondirection", cross, true);
  dock.addEventListener("focusin", remember);
  return () => {
    view?.removeEventListener("vgp_ondirection", cross, true);
    dock.removeEventListener("focusin", remember);
    if (frame) view?.cancelAnimationFrame?.(frame);
  };
}
