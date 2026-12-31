import { clipElements, openDocument, saveDocument } from "./document.ts";

const patchedAttributes = [
  "data-name",
  "data-volume",
  "data-fade-in",
  "data-fade-out",
  "data-motion",
  "data-effects",
];

const patchedStyles = [
  "left",
  "top",
  "width",
  "height",
  "object-fit",
  "font-family",
  "font-size",
  "font-weight",
  "color",
  "text-align",
];

const withoutPatchedParts = (html: string): string => {
  const opened = openDocument(html);
  clipElements(opened).forEach((element) => {
    patchedAttributes.forEach((name) => element.removeAttribute(name));
    patchedStyles.forEach((name) => element.style.removeProperty(name));
    if (element.classList.contains("bower-text")) {
      element.textContent = "";
    }
  });
  return saveDocument(opened);
};

export const needsReload = (before: string, after: string): boolean =>
  withoutPatchedParts(before) !== withoutPatchedParts(after);
