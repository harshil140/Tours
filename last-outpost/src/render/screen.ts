/** Canvas pixels per CSS pixel. Rendering at this density keeps the art sharp on phones. */
export const DPR = Math.min(2, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);
