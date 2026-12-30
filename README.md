# DeckyTide

A standalone Decky plugin that adds circular shortcuts to Steam Deck Home. Steam supplies the selected game or app’s background artwork, which extends behind the shortcuts and fades gradually to black at the Home tabs. Missing artwork leaves a black background.

**Hardware test build** · [Download the newest prerelease](https://github.com/Berna1337/DeckyTide/releases). Steam client updates can change Home markup or controller focus. Please include your Steam client channel and interface scale with any issue.

## Install

1. Install Decky Loader. Disable any other Home layout theme, including the earlier CSS Loader prototype.
2. Download the **DeckyTide-…zip** release asset. Leave the ZIP intact. GitHub's automatic source archives do not include the compiled plugin.
3. In Gaming Mode open **… → Decky → Settings**. Enable developer mode in Decky's General settings if necessary. In Developer choose **Install Plugin from ZIP** and select the file.
4. Return to Home. Open **… → Decky → DeckyTide** to adjust the theme. Repeat the ZIP install with a newer version to update.

## Refresh Home

On the Steam Home screen, open **… → Decky → DeckyTide → Refresh Home**. This rescans the gamepad window, reloads the styles and rebuilds the shortcut row while keeping your settings. The number in the status line tracks manual refreshes.

**Home active** or **Layout active** means the plugin located the screen. If you see **Home not found** or **Waiting for Home** while on Home, include the status line and a screenshot in your report. Turn on Snow controls for a clear visual check.

## Try it

- Press Down from recent games or Up from the Home tabs to enter the shortcut row. Steam handles Left, Right and A. DeckyTide remembers the last shortcut you focused while Home remains mounted. Power requests Steam's menu. It never issues a shutdown command.
- Down from games keeps the same view until you press Down again for the Home tabs. Up from What’s New restores the games view with the shortcuts focused. Press Down to scroll back to the same tab. Reversing direction during a transition starts from the current position.
- Snow controls changes the shortcut discs, header and footer. The artwork and black fallback stay the same. Reduce motion disables smooth scrolling and scale transitions.
- Select a shortcut under Edit shortcut to hide it or move it. Preferences are stored locally in Steam's browser storage.
- Check that you can scroll through recent games, reach the native tabs and open a game page. A wide first cover is normal. If game names clip, disable Title above covers.

Disable **Enable on Home** for the stock layout, or uninstall through Decky. The plugin checks Steam’s Home classes, navigation route and layout before applying the theme. Icons are bundled. Steam manages its own artwork. No CSS Loader, Python service, root flag or external asset downloads are required.

## Cover styles

**DeckyTide → Cover style** changes just the game covers. All three styles keep the artwork fade, circular shortcuts and Home navigation.

| Style | What changes |
| --- | --- |
| Balanced (default) | Keeps the selected cover size, glow, outline and rounded corners. Focus changes immediately while Steam scrolls the row. |
| Rounded only | Rounds the corners and leaves cover spacing, focus and movement to Steam. Your saved spacing returns when you switch back. |
| Animated | Restores Alpha 7’s 180 ms cover zoom. Reduce motion overrides the zoom. |

DeckyTide uses Steam’s own image when the banner can fill the space. If Steam clips it, a separate layer shows the same artwork. The native banner keeps its size while the next image loads. Missing artwork stays black.

## Compare Home responsiveness

1. On Home, open **DeckyTide → Home frame timing → Measure Home**. Close the panel within three seconds.
2. Scroll left and right through recent games for ten seconds. Open DeckyTide again to see the reading.
3. Repeat with another **Cover style** and with **Enable on Home** off. Use the same games, refresh rate and other plugins. Turn the theme back on afterwards.

The latest reading for each style and the Off reading stay in memory until the plugin reloads. Median shows typical time between browser animation frames. The 95th percentile (p95) shows how long slower frames took. Lower is better. These readings measure Steam’s browser UI timing. Game FPS and controller latency are separate measurements. Sampling stops automatically and nothing is sent off the device.

## Development

Use Node 24, npm, and Python 3 for packaging. Run `npm ci --ignore-scripts` followed by `npm run package`. Tests exercise the compiled plugin in a simulated Steam DOM. Actual controller behavior and Steam navigation still require a Deck. Changing the alpha version in package.json and the lockfile on main triggers the prerelease workflow.

The original CSS Loader prototype is preserved in [Git history](https://github.com/Berna1337/DeckyTide/tree/299a7d2ef78843871f4d7f5ab14fa69a9fbe4d17).
