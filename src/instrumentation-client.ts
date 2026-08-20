/**
 * Runs synchronously after HTML load, before React hydration.
 * Cursor's embedded browser (and some extensions) inject attributes like
 * `data-cursor-ref` into the DOM before hydrate — React treats that as a
 * mismatch and Next.js opens a full-screen error overlay that blocks clicks.
 * Strip known tooling attrs early so P0 UI stays interactive in dev.
 */

const TOOLING_ATTRS = ["data-cursor-ref", "data-gwf-id"] as const;

function isToolingAttr(name: string): boolean {
  return (
    name.startsWith("data-cursor") ||
    (TOOLING_ATTRS as readonly string[]).includes(name)
  );
}

function stripAttrsFromElement(el: Element): void {
  for (const attr of [...el.attributes]) {
    if (isToolingAttr(attr.name)) {
      el.removeAttribute(attr.name);
    }
  }
}

function stripToolingAttrs(root: ParentNode = document): void {
  if (root instanceof Element) {
    stripAttrsFromElement(root);
  }

  const nodes = root.querySelectorAll?.("*");
  if (!nodes) {
    return;
  }

  for (const node of nodes) {
    stripAttrsFromElement(node);
  }
}

function stripFromNode(node: Node): void {
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return;
  }

  stripToolingAttrs(node as Element);
}

stripToolingAttrs(document);

const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    if (mutation.type === "attributes" && mutation.target instanceof Element) {
      const name = mutation.attributeName;
      if (name && isToolingAttr(name) && mutation.target.hasAttribute(name)) {
        mutation.target.removeAttribute(name);
      }
      continue;
    }

    for (const node of mutation.addedNodes) {
      stripFromNode(node);
    }
  }
});

observer.observe(document.documentElement, {
  subtree: true,
  childList: true,
  attributes: true,
});

// Stop watching shortly after hydrate — keep cost off the steady-state path.
window.setTimeout(() => observer.disconnect(), 5000);
