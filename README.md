# Steam Deck Home theme

A CSS Loader theme for Steam Deck with flowing waves, rounded covers and a choice of OLED or Snow. This is an early test build. The project name is provisional.

## Installation

Clone this repository into `~/homebrew/themes/steam-deck-css-theme` or use the ZIP instructions below. If you download the GitHub source ZIP, rename the extracted folder to remove the branch suffix.

Place the steam-deck-css-theme folder directly inside ~/homebrew/themes/ in Desktop Mode.
Check that ~/homebrew/themes/steam-deck-css-theme/theme.json exists. Keep this folder name for the wave assets.
In Gaming Mode, open Decky → CSS Loader, refresh themes and enable steam-deck-css-theme.
Disable competing Home, carousel and background styles during the first test.

Start on OLED. Move across several games, return to the first, move down to the
tabs and back, then open a game page and return. Switch to Snow and check the
status area and bottom prompts. The last-played capsule can be wide. Steam
manages cover art, row scrolling, focus, status icons and button assignments.

If the title clips, set Title to Native. Still freezes the waves, Off removes
them. Reduced stops the custom wave and focus motion. OS reduced motion also
takes priority. Accent sets both the waves and the highlight. For a performance
comparison, try Still or Off. If waves are absent, verify steam-deck-css-theme/waves contains
three SVGs and the theme is not nested inside a second steam-deck-css-theme folder.

For feedback include a Home screenshot, Steam client channel and interface
scale. This is a CSS-only prototype with no scripts or additional plugins.
Disable steam-deck-css-theme in CSS Loader to revert. To uninstall, remove only the steam-deck-css-theme
folder after disabling it and refresh themes.
