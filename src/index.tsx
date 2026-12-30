import { Component, ReactNode, useState } from "react";
import { createPortal } from "react-dom";
import { definePlugin, routerHook, toaster } from "@decky/api";
import {
  ButtonItem,
  DropdownItem,
  Focusable,
  Navigation,
  PanelSection,
  PanelSectionRow,
  ToggleField,
} from "@decky/ui";
import {
  FaLayerGroup,
  FaShoppingBag,
  FaUserFriends,
  FaDownload,
  FaCog,
  FaPowerOff,
  FaWater,
} from "react-icons/fa";
import { measureHome, stopTest, useResults } from "./diagnostics";
import { start, useHost, useStatus, refresh, dockError } from "./home";
import {
  accents,
  coverStyles,
  defaults,
  Label,
  labels,
  save,
  spacing,
  usePrefs,
} from "./preferences";

const icons = {
  Library: FaLayerGroup,
  Store: FaShoppingBag,
  Friends: FaUserFriends,
  Downloads: FaDownload,
  Settings: FaCog,
  Power: FaPowerOff,
};
const colors = [
  "#00b9ac",
  "#ff791d",
  "#438aff",
  "#bc5bfd",
  "#93a5b8",
  "#ff4958",
];
function open(label: Label, parent: HTMLElement) {
  try {
    if (label === "Settings") {
      // Settings may be a nested navigator rather than a callable function.
      const urls = (parent.ownerDocument.defaultView?.SteamClient?.URL ??
        window.SteamClient?.URL) as unknown as {
        ExecuteSteamURL?: (url: string) => void;
      };
      if (typeof urls?.ExecuteSteamURL === "function") {
        try {
          return urls.ExecuteSteamURL("steam://open/settings/");
        } catch {
          /* use the gamepad route below */
        }
      }
      return Navigation.Navigate("/settings/general");
    }
    const steam = window.SteamUIStore;
    const win = steam?.GetFocusedWindowInstance?.();
    const nav =
      win?.m_Navigator ??
      (win as { Navigator?: NonNullable<typeof win>["m_Navigator"] })
        ?.Navigator;
    switch (label) {
      case "Library":
        return nav?.LibraryTab
          ? nav.LibraryTab("AllGames")
          : Navigation.NavigateToLibraryTab();
      case "Store":
        return Navigation.NavigateToSteamWeb("https://store.steampowered.com/");
      case "Friends":
        return Navigation.NavigateToChat();
      case "Downloads":
        return nav?.Downloads
          ? nav.Downloads()
          : Navigation.Navigate("/downloads");
      case "Power":
        if (steam?.OpenPowerMenu)
          return steam.OpenPowerMenu(parent, () => parent.focus());
        return Navigation.OpenPowerMenu(parent);
    }
  } catch (error) {
    console.warn("[DeckyTide]", error);
    toaster.toast({
      title: "DeckyTide",
      body: "Open " + label + " from the Steam menu on this client.",
    });
  }
}

function Dock() {
  const p = usePrefs();
  const items = p.order.filter((label) => !p.hidden.includes(label));
  if (!p.shortcuts || !items.length || !Focusable) return null;
  return (
    <Focusable className="tide-row" flow-children="horizontal">
      {items.map((label) => {
        const Icon = icons[label];
        const color =
          label === "Settings" && p.snow
            ? "#394657"
            : colors[labels.indexOf(label)];
        return (
          <Focusable
            className="tide-item"
            key={label}
            role="button"
            aria-label={label}
            tabIndex={0}
            noFocusRing
            onOKActionDescription={"Open " + label}
            onActivate={(e) =>
              open(label, (e.currentTarget as HTMLElement) || document.body)
            }
            onClick={(e) => open(label, e.currentTarget)}
          >
            <span className="tide-icon" style={{ color }}>
              <Icon />
            </span>
            <span>{label}</span>
          </Focusable>
        );
      })}
    </Focusable>
  );
}
function Home() {
  const host = useHost();
  return host ? (
    <Guard key={host.dataset.generation}>
      <Shortcuts host={host} />
    </Guard>
  ) : null;
}

function Shortcuts({ host }: { host: HTMLElement }) {
  return createPortal(<Dock />, host);
}
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    dockError();
    console.error("[DeckyTide]", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function Diagnostics() {
  const { running, message, readings } = useResults();
  return (
    <PanelSection title="Home frame timing">
      <PanelSectionRow>
        <ButtonItem onClick={running ? stopTest : measureHome}>
          {running ? "Cancel test" : "Measure Home"}
        </ButtonItem>
      </PanelSectionRow>
      <div
        style={{ fontSize: "13px", padding: "4px 16px 10px", lineHeight: 1.5 }}
      >
        {message ||
          "Close this panel within 3 seconds, then scroll through games for 10 seconds. Compare cover styles or turn Enable on Home off."}
        {Object.entries(readings).map(([name, value]) => (
          <div key={name}>
            {name} · {value}
          </div>
        ))}
        {Object.keys(readings).length > 0 && (
          <div>
            Lower is better. The slowest 5% of frames take at least the p95
            time.
          </div>
        )}
      </div>
    </PanelSection>
  );
}
function Settings() {
  const status = useStatus();
  const p = usePrefs();
  const [item, select] = useState<Label>("Library");
  const toggle = (
    label: string,
    key: "enabled" | "snow" | "shortcuts" | "above" | "reduced",
  ) => (
    <PanelSectionRow>
      <ToggleField
        label={label}
        checked={p[key]}
        onChange={(v) => save({ [key]: v })}
      />
    </PanelSectionRow>
  );
  const choice = (
    label: string,
    key: "accent" | "spacing" | "coverStyle",
    options: readonly string[],
  ) => (
    <PanelSectionRow>
      <DropdownItem
        label={label}
        selectedOption={p[key]}
        rgOptions={options.map((data) => ({ data, label: data }))}
        onChange={(o) => save({ [key]: o.data })}
      />
    </PanelSectionRow>
  );
  const move = (step: number) => {
    const order = [...p.order],
      i = order.indexOf(item);
    order.splice(i, 1);
    order.splice(i + step, 0, item);
    save({ order });
  };
  return (
    <>
      <PanelSection title="DeckyTide">
        {toggle("Enable on Home", "enabled")}
        <PanelSectionRow>
          <ButtonItem disabled={!p.enabled} onClick={refresh}>
            Refresh Home
          </ButtonItem>
        </PanelSectionRow>
        <div
          style={{ fontSize: "13px", padding: "4px 16px 10px", opacity: 0.86 }}
        >
          Alpha 8 · {status}
        </div>
        {toggle("Snow controls", "snow")}
        {choice("Accent", "accent", Object.keys(accents))}
        {choice("Cover style", "coverStyle", coverStyles)}
        {p.coverStyle !== "Rounded only" &&
          choice("Cover spacing", "spacing", Object.keys(spacing))}
        {toggle("Title above covers", "above")}
        {toggle("Reduce motion", "reduced")}
      </PanelSection>
      <PanelSection title="Shortcuts">
        {toggle("Show shortcuts", "shortcuts")}
        {p.shortcuts && (
          <>
            <PanelSectionRow>
              <DropdownItem
                label="Edit shortcut"
                selectedOption={item}
                rgOptions={p.order.map((data, i) => ({
                  data,
                  label: i + 1 + ". " + data,
                }))}
                onChange={(o) => select(o.data)}
              />
            </PanelSectionRow>
            <PanelSectionRow>
              <ToggleField
                label={"Show " + item}
                checked={!p.hidden.includes(item)}
                onChange={(v) =>
                  save({
                    hidden: v
                      ? p.hidden.filter((x) => x !== item)
                      : [...p.hidden, item],
                  })
                }
              />
            </PanelSectionRow>
            <PanelSectionRow>
              <ButtonItem
                disabled={item === p.order[0]}
                onClick={() => move(-1)}
              >
                Move earlier
              </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
              <ButtonItem
                disabled={item === p.order.at(-1)}
                onClick={() => move(1)}
              >
                Move later
              </ButtonItem>
            </PanelSectionRow>
          </>
        )}
        <PanelSectionRow>
          <ButtonItem onClick={() => save(defaults)}>Reset defaults</ButtonItem>
        </PanelSectionRow>
      </PanelSection>
      <Diagnostics />
    </>
  );
}

export default definePlugin(() => {
  const stop = start();
  routerHook.addGlobalComponent("DeckyTideHome", Home);
  return {
    name: "DeckyTide",
    icon: <FaWater />,
    titleView: <strong>DeckyTide</strong>,
    content: <Settings />,
    onDismount() {
      stopTest();
      stop();
      routerHook.removeGlobalComponent("DeckyTideHome");
    },
  };
});
