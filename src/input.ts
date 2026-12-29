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
  button.focus();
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
  // Home's carousel and dock share one vertical viewport. Keep the carousel's
  // horizontal scroll and Steam's selected game intact when returning from tabs.
  function showGames() {
    for (
      let el: HTMLElement | null = dock.parentElement;
      el;
      el = el.parentElement
    ) {
      if (el.scrollTop && (!row || el.contains(row))) el.scrollTop = 0;
      if (el === root) break;
    }
  }
  function returnToTop() {
    showGames();
    if (frame) view?.cancelAnimationFrame?.(frame);
    // Steam also schedules a focus scroll. Correct that once, before paint.
    frame =
      view?.requestAnimationFrame?.(() => {
        frame = 0;
        if (
          dock.isConnected &&
          (dock.contains(root.ownerDocument.activeElement) ||
            dock.querySelector(".gpfocus"))
        )
          showGames();
      }) ?? 0;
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
      dock.contains(source) ||
      e.defaultPrevented
    )
      return;
    if (source.closest('[role="dialog"],[aria-modal="true"],[inert]')) return;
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
    if (!next || !next.isConnected || !enter(next, dir)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    detail.event?.preventDefault?.();
    detail.event?.stopPropagation?.();
    if (fromTabs) returnToTop();
    else next.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }
  view?.addEventListener("vgp_ondirection", cross, true);
  dock.addEventListener("focusin", remember);
  return () => {
    view?.removeEventListener("vgp_ondirection", cross, true);
    dock.removeEventListener("focusin", remember);
    if (frame) view?.cancelAnimationFrame?.(frame);
  };
}
