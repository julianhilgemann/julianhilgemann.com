/**
 * Shared motion toolkit for the pages that opt in (homepage, About). Page
 * entry points (home.ts, about.ts) call initPageMotion() and then add their
 * own pieces; components only carry data-* hooks.
 *
 * Hooks handled here:
 *   [data-intro]           hidden pre-paint by `html.motion-intro` (MotionIntro.astro)
 *   [data-page-title]      load intro: lines rise out of masks       ┐
 *   [data-intro-fade]      load intro: fade + rise after the title   │ playIntro()
 *   [data-intro-stagger]   load intro: children arrive in sequence   │
 *   [data-intro-visual]    load intro: a figure fades up             │
 *   [data-intro-backdrop]  load intro: slow fade (network canvas)    ┘
 *   [data-reveal-lines]    heading, line-masked reveal on scroll
 *   [data-reveal]          fade + rise on scroll
 *   [data-reveal-stagger]  children fade + rise in sequence on scroll
 *   [data-reveal-batch]    children rise one by one as each scrolls into view (tall items)
 *   [data-count]           a figure counts up once (data-prefix is kept)
 *   .spotlight-card        cursor-following light (see global.css); runs even
 *                          under reduced motion, since nothing moves
 *
 * Tone follows cntxt/design.md: micro-interactions, fade + translateY
 * reveals, nothing that competes with the content. Distances and pace are
 * design tokens (src/styles/tokens.mjs → motion).
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

import { motion } from "../styles/tokens.mjs";

gsap.registerPlugin(ScrollTrigger, SplitText);

/** One rise, one pace for every reveal on the site (tokens.mjs → motion.reveal). */
const REVEAL = motion.reveal;

export { gsap, ScrollTrigger, SplitText };

const root = document.documentElement;
export const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/**
 * False once the pre-paint class is gone — either never set (reduced motion)
 * or dropped by its safety timeout because this bundle arrived late. An
 * intro animated after that point would make visible content flash.
 */
export const introPending = () => root.classList.contains("motion-intro");
/** Call once every intro element holds its hidden state inline. */
export const releaseIntro = () => root.classList.remove("motion-intro");

/**
 * Split into masked lines and rise them in. `splitVars` passes SplitText
 * options through (`ignore` keeps an element whole).
 *
 * The split stays after the rise: reverting it straight away let the browser
 * re-break the lines its own way, which on some headings visibly re-wrapped
 * the text the moment it landed. Frozen line breaks would clip inside their
 * masks once the element's width changes, so the first width change reverts
 * it; by then the text is reflowing anyway.
 */
export function riseLines(el: HTMLElement, vars: gsap.TweenVars = {}, splitVars: Partial<SplitText.Vars> = {}) {
    const split = SplitText.create(el, { type: "lines", mask: "lines", linesClass: "split-line", ...splitVars });
    gsap.set(el, { autoAlpha: 1 });
    const width = el.offsetWidth;
    const watch = new ResizeObserver(() => {
        if (el.offsetWidth === width) return;
        watch.disconnect();
        split.revert();
    });
    watch.observe(el);
    const tween = gsap.from(split.lines, {
        yPercent: 110,
        duration: 1.15,
        stagger: 0.09,
        ease: "expo.out",
        ...vars,
    });
    return { split, tween };
}

/** Keep an endless animation off the compositor while nobody can see it. */
export function whileVisible(el: Element, make: () => gsap.core.Animation | gsap.core.Animation[]) {
    const made = make();
    const anims = Array.isArray(made) ? made : [made];
    ScrollTrigger.create({
        trigger: el,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => anims.forEach((a) => (self.isActive ? a.play() : a.pause())),
    });
}

/**
 * The shared load intro. `extra` adds page-specific steps to the same
 * timeline before the pre-paint hide is released, so they can claim their
 * own hidden states first.
 */
export function playIntro(extra?: (tl: gsap.core.Timeline) => void) {
    if (!introPending()) return releaseIntro();

    const tl = gsap.timeline({ delay: 0.1 });
    const title = document.querySelector<HTMLElement>("[data-page-title]");
    if (title) tl.add(riseLines(title).tween, 0);
    document.querySelectorAll<HTMLElement>("[data-intro-backdrop]").forEach((el) => {
        tl.from(el, { autoAlpha: 0, duration: 2.4, ease: "power2.out" }, 0);
    });
    const fades = document.querySelectorAll<HTMLElement>("[data-intro-fade]");
    if (fades.length) {
        tl.from(fades, { autoAlpha: 0, y: REVEAL.y, duration: REVEAL.duration, stagger: REVEAL.stagger, ease: REVEAL.ease }, 0.3);
    }
    document.querySelectorAll<HTMLElement>("[data-intro-stagger]").forEach((group) => {
        tl.from(
            group.children,
            {
                autoAlpha: 0,
                y: REVEAL.y,
                duration: REVEAL.duration,
                stagger: REVEAL.stagger,
                ease: REVEAL.ease,
                // Hand the children back to CSS so their hover transitions work.
                clearProps: "transform,opacity,visibility",
            },
            0.4,
        );
    });
    const visual = document.querySelector<HTMLElement>("[data-intro-visual]");
    if (visual) tl.from(visual, { autoAlpha: 0, y: 32, duration: 1.4, ease: REVEAL.ease }, 0.35);

    extra?.(tl);
    releaseIntro();
}

/**
 * Wires the shared hooks. Returns whether motion is allowed, so the caller
 * knows whether to set up its own animations.
 */
export function initPageMotion(): boolean {
    initSpotlights();
    if (reducedMotion) {
        releaseIntro();
        return false;
    }
    initReveals();
    return true;
}

function initSpotlights() {
    document.querySelectorAll<HTMLElement>(".spotlight-card").forEach((card) => {
        card.addEventListener("pointermove", (e) => {
            const rect = card.getBoundingClientRect();
            card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
            card.style.setProperty("--my", `${e.clientY - rect.top}px`);
        });
    });
}

function initReveals() {
    // Hidden by opacity alone, not autoAlpha: `visibility: hidden` would take
    // everything below the fold out of the tab order and away from screen
    // readers. Tabbing to a hidden link scrolls it in, which reveals it; one
    // already on screen but below the reveal line would not scroll, so it is
    // brought to the middle.
    document.addEventListener("focusin", ({ target }) => {
        if (!(target instanceof HTMLElement) || !target.closest("[data-reveal], [data-reveal-stagger], [data-reveal-batch]")) return;
        const { top } = target.getBoundingClientRect();
        if (top > innerHeight * 0.8 && target.matches(":focus-visible")) target.scrollIntoView({ block: "center" });
    });

    document.querySelectorAll<HTMLElement>("[data-reveal-lines]").forEach((el) => {
        gsap.set(el, { opacity: 0 });
        // Split on entry, not up front — a split made at load would be stale
        // (and clip) if the viewport changed before the reader got here.
        ScrollTrigger.create({
            trigger: el,
            start: "top 88%",
            once: true,
            onEnter: () => riseLines(el),
        });
    });

    document.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
        gsap.from(el, {
            opacity: 0,
            y: REVEAL.y,
            duration: REVEAL.duration,
            ease: REVEAL.ease,
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
    });

    document.querySelectorAll<HTMLElement>("[data-reveal-batch]").forEach((el) => {
        const items = Array.from(el.children) as HTMLElement[];
        gsap.set(items, { opacity: 0, y: REVEAL.yLarge });
        ScrollTrigger.batch(items, {
            start: "top 90%",
            once: true,
            onEnter: (batch) =>
                gsap.to(batch, {
                    opacity: 1,
                    y: 0,
                    duration: REVEAL.duration,
                    stagger: REVEAL.stagger,
                    ease: REVEAL.ease,
                    clearProps: "transform,opacity",
                }),
        });
    });

    // Markup ships the final figure, so no-JS and reduced-motion readers see it.
    document.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
        const target = Number(el.dataset.count);
        const prefix = el.dataset.prefix ?? "";
        const state = { value: 0 };
        el.textContent = `${prefix}0`;
        gsap.to(state, {
            value: target,
            duration: 1.6,
            ease: "power2.out",
            onUpdate: () => (el.textContent = `${prefix}${Math.round(state.value)}`),
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
        });
    });

    document.querySelectorAll<HTMLElement>("[data-reveal-stagger]").forEach((el) => {
        gsap.from(el.children, {
            opacity: 0,
            y: REVEAL.y,
            duration: REVEAL.duration,
            stagger: REVEAL.stagger,
            ease: REVEAL.ease,
            // Hand the children back to CSS so their hover transitions work.
            clearProps: "transform,opacity",
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
        });
    });
}
