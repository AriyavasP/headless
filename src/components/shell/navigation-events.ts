// NavigationProgress starts on link clicks by itself. Code that navigates with router.push (the sort
// menu, the filter panel) calls announceNavigation() first, so the progress bar and the loading overlay show for it too.
export const NAVIGATION_START_EVENT = "rea:navigation-start";

export function announceNavigation() {
  window.dispatchEvent(new Event(NAVIGATION_START_EVENT));
}
