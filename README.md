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

## Development

Use Node 24, npm, and Python 3 for packaging. Run `npm ci --ignore-scripts` followed by `npm run package`. Tests exercise the compiled plugin in a simulated Steam DOM. Actual controller behavior and Steam navigation still require a Deck. Changing the alpha version in package.json and the lockfile on main triggers the prerelease workflow.

The original CSS Loader prototype is preserved in [Git history](https://github.com/Berna1337/DeckyTide/tree/299a7d2ef78843871f4d7f5ab14fa69a9fbe4d17).
