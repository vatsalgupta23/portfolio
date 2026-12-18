/** Everything the browser would put in the tab order. */
const FOCUSABLE =
  'a[href], area[href], button, input, select, textarea, iframe, summary, audio[controls], video[controls], [contenteditable=""], [contenteditable="true"], [tabindex]';
const SAVED = "data-binder-tabindex";

function remove(el: Element) {
  if (el.hasAttribute(SAVED)) return;
  el.setAttribute(SAVED, el.getAttribute("tabindex") ?? "");
  el.setAttribute("tabindex", "-1");
}

/**
 * Takes a visually hidden layer out of the keyboard tab order without hiding
 * it from assistive tech (unlike `inert`): every focusable gets tabindex=-1,
 * including ones added later. The returned function restores the original
 * tabindex values.
 */
export function removeFromTabOrder(root: Element): () => void {
  const sweep = (node: Element) => {
    if (node.matches(FOCUSABLE)) remove(node);
    node.querySelectorAll(FOCUSABLE).forEach(remove);
  };
  sweep(root);
  const observer = new MutationObserver((records) => {
    for (const r of records) r.addedNodes.forEach((n) => n instanceof Element && sweep(n));
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    root.querySelectorAll(`[${SAVED}]`).forEach((el) => {
      const before = el.getAttribute(SAVED);
      el.removeAttribute(SAVED);
      if (before) el.setAttribute("tabindex", before);
      else el.removeAttribute("tabindex");
    });
  };
}
