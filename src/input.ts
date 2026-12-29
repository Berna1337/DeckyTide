import { getPrefs } from "./preferences";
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
  const reducedMotion = view?.matchMedia?.("(prefers-reduced-motion: reduce)");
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
  let movingToTabs = false;
  function cancel() {
    if (frame) view?.cancelAnimationFrame?.(frame);
    frame = 0;
    movingToTabs = false;
  }

  // Don't restart a CSS smooth scroll on every frame or when reducing motion.
  function setTop(box: HTMLElement, top: number) {
    if (box.scrollTo) box.scrollTo({ top, behavior: "instant" });
    else box.scrollTop = top;
  }

  // Capture the offset before BTakeFocus. Steam may scroll synchronously
  // as part of focusing the target, before our first animation frame.
  function align(
    box: HTMLElement,
    start: number,
    top: number,
    toTabs: boolean,
    animate: boolean,
  ) {
    cancel();
    const distance = top - start;
    if (
      !view?.requestAnimationFrame ||
      !animate ||
      getPrefs().reduced ||
      reducedMotion?.matches ||
      Math.abs(distance) < 2
    ) {
      setTop(box, top);
      if (view?.requestAnimationFrame) {
        frame = view.requestAnimationFrame(() => {
          frame = 0;
          if (box.isConnected && box.scrollTop !== top) setTop(box, top);
        });
      }
      return;
    }
    movingToTabs = toTabs;
    const duration = Math.min(270, 135 + Math.abs(distance) * 0.24);
    const began = view.performance.now();
    setTop(box, start);
    function tick(now: number) {
      frame = 0;
      if (!box.isConnected || !dock.isConnected || !view) {
        movingToTabs = false;
        return;
      }
      const t = Math.max(0, Math.min(1, (now - began) / duration));
      // Fast response with a gentle start and a longer deceleration.
      const remaining = distance * (1 - t) ** 3 * (1 + 2 * t);
      if (Math.abs(remaining) < 0.5) {
        setTop(box, top);
        movingToTabs = false;
        return;
      }
      if (t > 0) setTop(box, top - remaining);
      frame = view.requestAnimationFrame(tick);
    }
    frame = view.requestAnimationFrame(tick);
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
      (dir !== up && dir !== down) ||
      e.defaultPrevented ||
      !source?.closest ||
      !root.contains(source)
    )
      return;
    if (source.closest('[role="dialog"],[aria-modal="true"],[inert]')) return;
    if (dock.contains(source)) {
      if (dir !== down) {
        cancel();
        return;
      }
      const next = destination();
      if (!next) return;
      const box = scroller();
      const start = box.scrollTop;
      // Reuse Steam's actual resting position, including on rapid reversals.
      // Only the first crossing needs to measure the tab strip.
      let top = tabsTop;
      if (top === undefined || top <= gamesTop) {
        const bounds = box.getBoundingClientRect();
        const height = box.offsetHeight;
        const zoom = height ? bounds.height / height || 1 : 1;
        const offset = (tabs ?? next).getBoundingClientRect().top - bounds.top;
        top = Math.max(0, start + offset / zoom);
      }
      if (!enter(next, dir)) return;
      tabsTop = top;
      consume(e, detail.event);
      align(box, start, top, true, true);
      return;
    }
    const fromRow =
      dir === down &&
      (row?.contains(source) ||
        (!row && source.closest('[role="grid"],[class*="BasicGameCarousel"]')));
    const tab =
      dir === up &&
      source.closest(
        '[role="tab"],[role="tablist"],.ClGEWqq4TSI-,[class*="gamepadtabbedpage_Tab_"],.JeCIcIztz4Q-',
      );
    const fromTabs = tab && (!tabs || tabs.contains(tab) || tab.contains(tabs));
    if (!fromRow && !fromTabs) {
      cancel();
      return;
    }
    const next =
      last && dock.contains(last)
        ? last
        : dock.querySelector<HTMLElement>(".tide-item");
    if (!next?.isConnected) return;
    const box = scroller();
    const start = box.scrollTop;
    if (fromRow) gamesTop = start;
    else {
      previousTab = source.closest<HTMLElement>(tabSelector) ?? source;
      // A reversal must not save a half-scrolled position as the tab destination.
      if (!movingToTabs) tabsTop = start;
    }
    if (!enter(next, dir)) return;
    consume(e, detail.event);
    align(box, start, gamesTop, false, !!fromTabs);
  }
  view?.addEventListener("vgp_ondirection", cross, true);
  dock.addEventListener("focusin", remember);
  root.addEventListener("wheel", cancel, { capture: true, passive: true });
  root.addEventListener("pointerdown", cancel, true);
  return () => {
    view?.removeEventListener("vgp_ondirection", cross, true);
    dock.removeEventListener("focusin", remember);
    root.removeEventListener("wheel", cancel, true);
    root.removeEventListener("pointerdown", cancel, true);
    cancel();
  };
}
