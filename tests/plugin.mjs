import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act, createElement as h } from "react";
import * as jsx from "react/jsx-runtime";
import * as ReactDOM from "react-dom";
import { createRoot } from "react-dom/client";
import { setTimeout as wait } from "node:timers/promises";

test("installed bundle mounts, routes, saves preferences and cleans up Home", async () => {
  const { window } = new JSDOM('<div id="mount"></div><main></main>', {
    url: "https://steamloopback.host/",
  });
  const { document, localStorage } = window;
  const calls = [];
  let Surface;
  window.__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit =
    {
      connect: (_version, name) => {
        assert.equal(name, "DeckyTide");
        return {
          _version,
          routerHook: {
            addGlobalComponent: (_, component) => {
              Surface = component;
            },
            removeGlobalComponent: () => {
              Surface = null;
            },
          },
        };
      },
    };
  Object.assign(globalThis, {
    window,
    document,
    localStorage,
    MutationObserver: window.MutationObserver,
    SP_REACT: React,
    SP_JSX: jsx,
    SP_REACTDOM: ReactDOM,
    IS_REACT_ACT_ENVIRONMENT: true,
    DFL: {
      Navigation: new Proxy(
        {},
        {
          get:
            (_, key) =>
            (...args) =>
              calls.push([key, ...args]),
        },
      ),
      Focusable: ({ children, onClick, className, tabIndex }) =>
        h("div", { onClick, className, tabIndex }, children),
      PanelSection: "section",
      PanelSectionRow: "div",
      DropdownItem: ({ label, rgOptions, onChange }) =>
        label === "Cover style"
          ? h(
              "div",
              {},
              ...rgOptions.map((o) =>
                h(
                  "button",
                  { key: o.data, onClick: () => onChange(o) },
                  o.label,
                ),
              ),
            )
          : h("span", {}, label),
      ToggleField: ({ label, checked, onChange }) =>
        h("button", { onClick: () => onChange(!checked) }, label),
      ButtonItem: ({ onClick, children }) => h("button", { onClick }, children),
    },
  });
  const plugin = (await import("../dist/index.js")).default();
  const root = createRoot(document.querySelector("#mount"));
  const main = document.querySelector("main");
  const dock = () => document.querySelector("#deckytide-dock");
  const click = async (label) =>
    act(() =>
      [...document.querySelectorAll("button")]
        .find((x) => x.textContent === label)
        .click(),
    );
  await act(() =>
    root.render(h(React.Fragment, null, h(Surface), plugin.content)),
  );
  assert.equal(dock(), null);
  for (const [home, recent, tabs] of [
    [
      "gamepadhome_ScrollArea_123",
      "gamepadhomerecentgames_RecentGamesInnerContainer_xyz",
      "gamepadhome_TabbedContent_123",
    ],
    ["DaA-L7ruhkI-", "_4Lb5ZR7PF1g-", "tnXUD5b4-eI-"],
  ]) {
    main.innerHTML =
      '<div class="' +
      home +
      '"><div class="' +
      recent +
      '"></div><div class="' +
      tabs +
      '"></div></div>';
    await act(async () => {
      await wait(220);
    });
    assert.equal(document.querySelectorAll("#deckytide-dock").length, 1);
    assert.equal(dock().querySelectorAll("svg").length, 6);
    assert.equal(
      document.querySelectorAll("[data-deckytide-recent]").length,
      1,
    );
    const css = document.querySelector("style").textContent;
    assert.doesNotMatch(css, /data:image|dtide-drift|tide-idle|@keyframes/);
    const homeRoot = document.querySelector("[data-deckytide-home]");
    assert.equal(
      window.getComputedStyle(homeRoot).backgroundColor,
      "rgb(0, 0, 0)",
    );
    const hero = document.createElement("div");
    hero.className =
      "gamepadhomerecentgames_RecentGamesBackgroundContainer_xyz";
    const img = document.createElement("img");
    hero.append(img);
    homeRoot.prepend(hero);
    assert.notEqual(window.getComputedStyle(hero).opacity, "0");
    img.dispatchEvent(new window.Event("error"));
    assert.equal(img.hasAttribute("data-deckytide-broken"), true);
    img.dispatchEvent(new window.Event("load"));
    assert.equal(img.hasAttribute("data-deckytide-broken"), false);
  }
  for (const el of dock().querySelectorAll(".tide-item")) el.click();
  assert.deepEqual(
    calls.map((x) => x[0]),
    [
      "NavigateToLibraryTab",
      "NavigateToSteamWeb",
      "NavigateToChat",
      "Navigate",
      "Navigate",
      "OpenPowerMenu",
    ],
  );
  assert.equal(calls[3][1], "/downloads");
  assert.equal(calls[4][1], "/settings/general");
  const settings = dock().querySelectorAll(".tide-item")[4];
  window.SteamUIStore = {
    GetFocusedWindowInstance: () => ({ m_Navigator: { Settings: {} } }),
  };
  window.SteamClient = {
    URL: { ExecuteSteamURL: (url) => calls.push(["steam", url]) },
  };
  settings.click();
  assert.deepEqual(calls.at(-1), ["steam", "steam://open/settings/"]);
  window.SteamClient.URL.ExecuteSteamURL = () => {
    throw Error("unsupported");
  };
  settings.click();
  assert.deepEqual(calls.at(-1), ["Navigate", "/settings/general"]);
  const row = document.querySelector("[data-deckytide-recent]");
  const tabs = document.querySelector("[data-deckytide-tabs]");
  row.innerHTML = "<button>Game</button>";
  tabs.innerHTML =
    '<button role="tab">Whats New</button><button>News article</button>';
  const game = row.firstChild,
    tab = tabs.firstChild;
  const banner = document.querySelector(
    '[class*="RecentGamesBackgroundContainer"]',
  );
  const art = () =>
    document.querySelector("#deckytide-art").style.backgroundImage;
  function loaded(id) {
    const img = document.createElement("img");
    img.src = "https://example.test/steam/apps/" + id + "/library_hero.jpg";
    Object.defineProperties(img, {
      complete: { value: true },
      naturalWidth: { value: 1920 },
    });
    banner.append(img);
    img.dispatchEvent(new window.Event("load"));
    return img;
  }
  game.className = "appportrait_LibraryItemBox_x";
  game.dataset.appid = "123";
  const other = document.createElement("button");
  other.innerHTML =
    '<img src="https://steamloopback.host/librarycache/456_library.jpg">';
  row.append(other);
  game.focus();
  assert.ok(document.body.hasAttribute("data-deckytide-focused"));
  assert.ok(row.parentElement.hasAttribute("data-deckytide-cover-focus"));
  const first = loaded(123);
  other.focus();
  assert.equal(art(), "");
  assert.equal(window.getComputedStyle(banner).opacity, "0");
  loaded(456);
  first.dispatchEvent(new window.Event("load"));
  assert.match(art(), /apps\/456\//);
  game.focus();
  assert.match(art(), /apps\/123\//);
  const move = (target, button) => {
    target.focus();
    const event = new window.CustomEvent("vgp_ondirection", {
      bubbles: true,
      cancelable: true,
      detail: { button },
    });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  assert.equal(move(game, 11), false);
  assert.equal(move(game, 10), true);
  assert.equal(document.activeElement.textContent, "Library");
  assert.match(art(), /apps\/123\//);
  assert.equal(
    row.parentElement.hasAttribute("data-deckytide-cover-focus"),
    false,
  );
  assert.ok(document.body.hasAttribute("data-deckytide-focused"));
  assert.equal(move(settings, 11), false);
  assert.equal(move(settings, 10), true);
  assert.equal(document.activeElement, tab);
  const screen = row.closest("[data-deckytide-home]");
  screen.scrollTop = 420;
  row.scrollLeft = 276;
  assert.equal(move(tab, 9), true);
  assert.equal(screen.scrollTop, 0);
  assert.equal(row.scrollLeft, 276);
  assert.equal(document.activeElement, settings);
  for (let i = 0; i < 5; i++) {
    assert.equal(move(settings, 10), true);
    assert.equal(document.activeElement, tab);
    assert.equal(screen.scrollTop, 420);
    assert.equal(move(tab, 9), true);
    assert.equal(screen.scrollTop, 0);
    assert.equal(row.scrollLeft, 276);
    assert.equal(document.activeElement, settings);
  }
  // Simulate frames with a predictable clock, including mid-scroll reversals.
  const frames = new Map();
  let id = 0;
  let now = 0;
  const clock = window.performance.now;
  window.performance.now = () => now;
  window.requestAnimationFrame = (fn) => {
    frames.set(++id, fn);
    return id;
  };
  window.cancelAnimationFrame = (key) => frames.delete(key);
  function step(ms) {
    now += ms;
    const queue = [...frames.values()];
    frames.clear();
    queue.forEach((fn) => fn(now));
  }
  assert.equal(move(settings, 10), true);
  assert.equal(screen.scrollTop, 0);
  step(85);
  const mid = screen.scrollTop;
  assert.ok(mid > 0 && mid < 420);
  assert.equal(move(tab, 9), true);
  assert.equal(screen.scrollTop, mid);
  step(50);
  assert.ok(screen.scrollTop > 0 && screen.scrollTop < mid);
  step(400);
  assert.equal(screen.scrollTop, 0);
  move(settings, 10);
  step(400);
  assert.equal(screen.scrollTop, 420);
  await click("Reduce motion");
  move(tab, 9);
  assert.equal(screen.scrollTop, 0);
  step(20);
  await click("Reduce motion");
  move(settings, 10);
  step(65);
  screen.dispatchEvent(new window.Event("wheel"));
  const stopped = screen.scrollTop;
  step(400);
  assert.equal(screen.scrollTop, stopped);
  assert.equal(frames.size, 0);
  assert.equal(row.scrollLeft, 276);
  // Coalesce focus, native load and class changes in one presentation frame.
  const scan = banner.querySelectorAll.bind(banner);
  let queries = 0;
  banner.querySelectorAll = (q) => {
    queries++;
    return scan(q);
  };
  other.focus();
  game.focus();
  other.focus();
  other.dispatchEvent(new window.Event("vgp_onfocus", { bubbles: true }));
  first.dispatchEvent(new window.Event("load"));
  first.classList.add("gamepadhomerecentgames_OffScreen_x");
  await Promise.resolve();
  assert.equal(frames.size, 1);
  step(17);
  assert.match(art(), /apps\/456\//);
  assert.equal(queries, 0);
  assert.equal(screen.style.getPropertyValue("--dtide-art"), "");
  game.classList.add("unrelated");
  await Promise.resolve();
  assert.equal(frames.size, 0);
  banner.querySelectorAll = scan;
  await click("Measure Home");
  await act(() => {
    step(3000);
    for (let i = 0; i < 500; i++) step(20);
  });
  assert.match(
    document.body.textContent,
    /Balanced · 20.0 ms median · 20.0 ms p95/,
  );
  assert.equal(frames.size, 0);
  const theme = () => document.querySelector("#deckytide-theme").textContent;
  const options = () =>
    document.querySelector("#deckytide-options").textContent;
  const original = dock();
  assert.match(theme(), /--dtide-cover-transition, none/);
  assert.doesNotMatch(options(), /scale 180ms/);
  await click("Animated");
  assert.match(options(), /scale 180ms/);
  await click("Reduce motion");
  assert.doesNotMatch(options(), /scale 180ms/);
  await click("Reduce motion");
  await click("Rounded only");
  assert.equal(dock(), original);
  assert.match(theme(), /border-radius: 17px/);
  assert.doesNotMatch(
    theme(),
    /--dtide-cover-transition, none|CarouselCapsuleBackgroundGlow|focusring_FocusRing/,
  );
  assert.doesNotMatch(document.body.textContent, /Cover spacing/);
  assert.equal(
    JSON.parse(localStorage.getItem("deckytide.preferences.v1")).coverStyle,
    "Rounded only",
  );
  await click("Measure Home");
  await act(() => {
    step(3000);
    for (let i = 0; i < 1000; i++) step(10);
  });
  assert.match(document.body.textContent, /Rounded only · 10.0 ms median/);
  assert.match(document.body.textContent, /Balanced · 20.0 ms median/);
  await click("Balanced");
  assert.equal(dock(), original);
  assert.match(theme(), /focusring_FocusRing/);
  assert.match(document.body.textContent, /Cover spacing/);
  await click("Measure Home");
  await click("Cancel test");
  assert.equal(frames.size, 0);
  window.performance.now = clock;
  delete window.requestAnimationFrame;
  delete window.cancelAnimationFrame;
  screen.scrollTop = 0;
  assert.equal(move(tabs.lastChild, 9), false);
  // Exercise the Steam navigation-node path independently of ordinary DOM focus.
  let take;
  const key = Object.keys(settings).find((k) => k.startsWith("__reactFiber$"));
  const fiber = settings[key];
  settings[key] = {
    memoizedState: {
      memoizedState: {
        current: {
          m_element: settings,
          BTakeFocus: (...args) => {
            take = args;
            screen.scrollTop = 198;
            settings.focus();
          },
        },
      },
    },
  };
  assert.equal(move(game, 10), true);
  assert.deepEqual(take, [2, 10]);
  assert.equal(screen.scrollTop, 0);
  settings[key] = fiber;
  await click("Show shortcuts");
  assert.equal(move(game, 10), false);
  await click("Show shortcuts");
  assert.equal(move(game, 10), true);
  assert.equal(document.activeElement.textContent, "Library");
  const rules = document.querySelector("#deckytide-theme").textContent;
  assert.ok(
    !rules.includes("mask-position") && !rules.includes("dtide-breathe"),
  );
  assert.doesNotMatch(rules, /data-tide-idle/);
  await click("Snow controls");
  assert.equal(
    JSON.parse(localStorage.getItem("deckytide.preferences.v1")).snow,
    true,
  );
  await click("Move later");
  assert.equal(dock().querySelector(".tide-item").textContent, "Store");
  await click("Show Library");
  assert.equal(dock().querySelectorAll("svg").length, 5);
  for (let i = 0; i < 3; i++) {
    const old = dock();
    await click("Refresh Home");
    assert.notEqual(dock(), old);
    assert.equal(old.isConnected, false);
    assert.equal(document.querySelectorAll("#deckytide-dock").length, 1);
    assert.equal(document.querySelectorAll("#deckytide-theme").length, 1);
    assert.match(
      document.querySelector("#deckytide-options").textContent,
      /#f5fbfd/,
    );
    assert.equal(dock().querySelectorAll("svg").length, 5);
  }
  document.querySelector("#deckytide-theme").remove();
  await act(async () => {
    await wait(250);
  });
  assert.ok(document.querySelector("#deckytide-theme"));
  await click("Enable on Home");
  assert.equal(dock(), null);
  assert.equal(document.querySelector("style"), null);
  assert.equal(document.querySelector("#deckytide-art"), null);
  assert.equal(document.querySelector("[data-deckytide-banner]"), null);
  assert.equal(document.body.hasAttribute("data-deckytide-focused"), false);
  assert.equal(document.querySelector("[data-deckytide-cover-focus]"), null);
  // Compare readings while the theme is disabled. Neither test runs at idle.
  window.requestAnimationFrame = (fn) => {
    frames.set(++id, fn);
    return id;
  };
  window.cancelAnimationFrame = (key) => frames.delete(key);
  window.performance.now = () => now;
  await click("Measure Home");
  await act(() => {
    step(3000);
    for (let i = 0; i < 800; i++) step(i % 10 === 0 ? 30 : 10);
    step(400);
  });
  assert.match(document.body.textContent, /Off · 10.0 ms median · 30.0 ms p95/);
  assert.match(
    document.body.textContent,
    /Balanced · 20.0 ms median · 20.0 ms p95/,
  );
  assert.equal(frames.size, 0);
  window.performance.now = clock;
  delete window.requestAnimationFrame;
  delete window.cancelAnimationFrame;
  banner.style.position = "absolute";
  game.focus();
  await click("Enable on Home");
  assert.ok(dock());
  assert.equal(banner.dataset.deckytideBanner, "native");
  assert.ok(first.hasAttribute("data-deckytide-current"));
  assert.equal(art(), "");
  other.focus();
  assert.equal(first.hasAttribute("data-deckytide-current"), false);
  assert.match(
    banner.querySelector("[data-deckytide-current]").src,
    /apps\/456\//,
  );
  // Missing art should clear the old image without resetting banner geometry.
  const cold = document.createElement("button");
  cold.dataset.appid = "789";
  row.append(cold);
  cold.focus();
  assert.equal(banner.dataset.deckytideBanner, "native");
  assert.equal(banner.querySelector("[data-deckytide-current]"), null);
  assert.equal(art(), "");
  const arrived = loaded(789);
  assert.ok(arrived.hasAttribute("data-deckytide-current"));
  other.focus();
  arrived.dispatchEvent(new window.Event("load"));
  assert.match(
    banner.querySelector("[data-deckytide-current]").src,
    /apps\/456\//,
  );
  const clipped = document.createElement("div");
  banner.replaceWith(clipped);
  clipped.append(banner);
  await Promise.resolve();
  assert.match(art(), /apps\/456\//);
  assert.equal(banner.dataset.deckytideBanner, "hidden");
  const inline = document.createElement("div");
  inline.style.backgroundImage =
    'url("https://example.test/steam/apps/456/hero.jpg")';
  banner.replaceChildren(inline);
  await Promise.resolve();
  assert.match(art(), /456\/hero.jpg/);
  banner.remove();
  await Promise.resolve();
  assert.equal(art(), "");
  main.innerHTML = "";
  await act(async () => {
    await wait(220);
  });
  assert.equal(document.querySelector("style"), null);
  // Home is a different window. Its tabs have not loaded yet.
  const second = new JSDOM(
    '<div class="gamepadhome_ScrollArea_X"><div class="RecentGamesInnerContainer_X"></div></div>',
  );
  const doc = second.window.document;
  const mainWindow = {
    BrowserWindow: second.window,
    m_history: { location: { pathname: "/library/home" } },
  };
  window.SteamUIStore = {
    WindowStore: { GamepadUIMainWindowInstance: mainWindow },
  };
  await click("Refresh Home");
  assert.ok(doc.querySelector("#deckytide-theme"));
  assert.equal(doc.querySelectorAll(".tide-item").length, 5);
  assert.equal(dock(), null);
  // No matching class names. The Home route and accessible roles are sufficient.
  doc.body.innerHTML =
    '<section><div><div role="grid"></div></div><div><div role="tablist"></div></div></section>';
  await act(async () => {
    await wait(250);
  });
  assert.equal(doc.querySelector("section").dataset.deckytideHome, "");
  assert.equal(doc.querySelectorAll(".tide-item").length, 5);
  mainWindow.m_history.location.pathname = "/library";
  await click("Refresh Home");
  assert.equal(doc.querySelector("style"), null);
  assert.equal(doc.querySelector("#deckytide-dock"), null);
  mainWindow.m_history.location.pathname = "/library/home";
  doc.body.innerHTML =
    '<div class="xyz"><div class="abc"></div><div class="def"></div></div>';
  globalThis.DFL.findClassModule = (filter) =>
    [
      { ScrollArea: "xyz", TabbedContent: "def" },
      { RecentGamesInnerContainer: "abc" },
    ].find(filter);
  await click("Refresh Home");
  assert.equal(doc.querySelectorAll(".tide-item").length, 5);
  mainWindow.m_history.location.pathname = undefined;
  doc.body.innerHTML =
    '<section><div aria-label="Jogos recentes"></div><div role="tablist">Novidades Amigos Recomendados</div></section>';
  await click("Refresh Home");
  assert.equal(doc.querySelectorAll(".tide-item").length, 5);
  // The stylesheet is independent of the portal component.
  await act(() => root.unmount());
  assert.ok(doc.querySelector("#deckytide-theme"));
  plugin.onDismount();
  assert.equal(Surface, null);
  assert.equal(doc.querySelector("#deckytide-theme"), null);
  assert.equal(doc.querySelector("#deckytide-dock"), null);
  second.window.close();
  window.close();
});
