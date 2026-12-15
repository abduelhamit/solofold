// Solofold route: the in-page route, kept two-way in sync with the URL hash ("#/settings" <-> "/settings").
// Hash, not pushState: pushState to another path throws on file://.
import van from "vanjs-core";

const read = () => location.hash.slice(1) || "/";
export const route = van.state(read());
window.addEventListener("hashchange", () => (route.val = read()));
van.derive(() => {
  if (route.val !== read()) location.hash = route.val;
});
