# Interface design

The overview combines a map, selected-ground evidence and an hourly planning timeline. Ground comparison keeps concentrations beside station freshness and coverage. The planning form collects activity, grounds and availability in sequence, then shows eligible windows and exclusion reasons. Editing constraints retains the previous result until the next request.

Warm paper, forest ink and teal define the interface. Pollution colors identify concentration ranges. Headings use extra-bold type, key readings and controls use heavier weights, and supporting text uses a darker green-gray. Numeric values use tabular figures. Navigation, command search and a contextual request panel share the same page and ground selection state.

On smaller screens, the map fills the available width, primary navigation moves to the bottom, and the timeline scrolls horizontally. Dialogs and controls have accessible names; motion follows the system preference.

## Screenshots

- [Desktop overview](images/overview-desktop.png)
- [Mobile overview](images/overview-mobile.png)
- [Activity plan](images/activity-plan.png)

Browser tests cover all six views at 1440×900, 1280×800, 768×1024 and 390×844, checking horizontal overflow and uncaught page errors. The dashboard also has width and alignment checks at 1920, 2560 and 4200 pixels and after resizing back to 1440 pixels. Full captures are written to `test-results/screenshots/`.
