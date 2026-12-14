# Weather on the glass

The real Stockholm weather (Open-Meteo, refreshed every 30 minutes) now changes the desktop. Before this, it was only fetched and shown in the debug panel.

## New file: `os/weather.js`
- **Rain:** water beads build up on the CRT glass. Bigger drops stall, lurch and run down, wiping trails through the beads. You hear a soft rain bed with drops tapping the glass, and the room ambience gets slightly muffled.
- **Thunderstorm:** heavier rain, a lightning flash every 18–55 seconds, then distant thunder 1–3 seconds later.
- **Snow:** flakes drift past; some land on the glass and melt into water beads. Frost creeps into the corners, and the room goes quieter (a stronger muffle).
- **Fog:** the edges of the screen mist over with condensation (a soft blur and white haze). The middle stays readable.
- **Cloudy and clear:** nothing on the glass.
- **Tray:** a weather icon with the temperature (sun by day, moon at night, plus cloud, rain, snow, storm and fog icons). Hover it for details; click it for a "Weather in Stockholm" balloon. It's hidden if the weather can't be fetched.
- **K-Bit** comments on rain, snow, storm or fog once per visit. His line depends on the act: cheerful in Act 1, cold in Act 2, creepy in Act 3 or later ("It was storming that night too…").
- **Settings:**
  - Reduce motion: a still frame of the glass, with no animation or flashes.
  - Reduce sudden scares: no lightning flash; thunder still plays.
  - UI sounds off: silent.
  - The rain volume follows the OS ambience slider.
- **Performance:** about 30 fps, and it pauses while the desktop is hidden. It stops completely on shutdown.
- The debug panel's weather buttons (`knoxdebug`) now change everything live.

## Edited files
- `os/boot.js`: calls `weatherOnBoot()` after `storyOnBoot()`.
- `index.html`: adds `os/weather.js` after `os/easter-eggs.js`.
- `css/apps.css`: glass layer, haze, flash and tray styles. Appended only.
- Nothing was removed.
