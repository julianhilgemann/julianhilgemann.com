/**
 * The attributes of a project image: its own size, so the page does not jump
 * when it loads, and the smaller copies scripts/responsive-images.mjs made of
 * it, so each screen downloads what it can show. An image the script has not
 * seen yet is simply served as it is.
 */
import sizes from "../data/image-sizes.mjs";

/** Sources above this width are masters; the largest copy stands in for them. */
const MASTER = 1920;

/**
 * @param {string} path the image under public/, "/assets/x.webp"
 * @returns {{ src: string, srcset?: string, width?: number, height?: number }}
 */
export function imageAttrs(path) {
    const image = sizes[path];
    if (!image) return { src: path };

    const { width, height, widths } = image;
    const sources = widths.map((w) => ({ w, src: path.replace(/([^/]+)\.webp$/, `r/$1-${w}.webp`) }));
    if (width <= MASTER) sources.push({ w: width, src: path });
    return {
        src: sources[sources.length - 1].src,
        srcset: sources.map((s) => `${s.src} ${s.w}w`).join(", "),
        width,
        height,
    };
}
