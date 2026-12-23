/**
 * Keyboard manners for Klaro's settings dialog, which has none of its own:
 * Escape closes it, Tab stays inside it, and closing it returns focus to
 * wherever the reader was. Klaro builds the dialog whenever it likes, so the
 * listeners sit on the document and look it up. Imported by the layouts.
 */
const dialog = () => document.querySelector<HTMLElement>(".klaro .cookie-modal");

// The last thing focused outside Klaro: the footer's "Cookies" button, or
// nothing on a first visit, when the dialog was opened from the notice.
let opener: HTMLElement | null = null;
document.addEventListener("focusin", (e) => {
    if (e.target instanceof HTMLElement && !e.target.closest(".klaro")) opener = e.target;
});

document.addEventListener("keydown", (e) => {
    const modal = dialog();
    if (!modal) return;
    if (e.key === "Escape") {
        modal.querySelector<HTMLElement>(".hide")?.click();
        return;
    }
    if (e.key !== "Tab") return;
    const stops = [...modal.querySelectorAll<HTMLElement>("a[href], button, input")].filter(
        (el) => el.tabIndex >= 0 && el.getClientRects().length > 0,
    );
    if (!stops.length) return;
    const at = stops.indexOf(document.activeElement as HTMLElement);
    const next = e.shiftKey ? (at <= 0 ? stops.length - 1 : -1) : at === stops.length - 1 || at === -1 ? 0 : -1;
    if (next === -1) return; // the browser's own order does the rest
    e.preventDefault();
    stops[next].focus();
});

// Any button that closes the dialog drops focus on <body>; Klaro focuses the
// notice itself when it goes back to that.
document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element) || !e.target.closest(".klaro .cookie-modal")) return;
    setTimeout(() => {
        if (!dialog() && document.activeElement === document.body) opener?.focus({ preventScroll: true });
    }, 50);
});
