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
      Focusable: ({ children, onClick, className }) =>
        h("div", { onClick, className }, children),
      PanelSection: "section",
      PanelSectionRow: "div",
      DropdownItem: () => null,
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
    assert.equal(
      document
        .querySelector("style")
        .textContent.match(/data:image\/svg\+xml;base64/g).length,
      3,
    );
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
  assert.equal(calls[4][1], "/settings");
  await click("Snow light mode");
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
  await click("Enable on Home");
  assert.ok(dock());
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
