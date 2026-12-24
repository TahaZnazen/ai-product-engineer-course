import { indentWithTab } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { PostgreSQL, sql } from "@codemirror/lang-sql";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { keymap } from "@codemirror/view";
import { Prec } from "@codemirror/state";
import { tags as t } from "@lezer/highlight";
import { basicSetup, EditorView } from "codemirror";

const colours = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier], color: "var(--blue)" },
  { tag: [t.string, t.special(t.string)], color: "var(--str)" },
  { tag: [t.number, t.bool, t.null], color: "var(--num)" },
  { tag: [t.comment], color: "var(--soft)", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.definition(t.variableName))], color: "var(--fn)" },
]);
const look = EditorView.theme({
  "&": { color: "var(--ink)" }, ".cm-gutters": { background: "var(--card)", color: "var(--soft)", border: "0" },
  ".cm-content": { caretColor: "var(--ink)" }, ".cm-cursor": { borderLeftColor: "var(--ink)" },
  ".cm-activeLine, .cm-activeLineGutter": { background: "color-mix(in srgb, var(--glass) 60%, transparent)" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": { background: "color-mix(in srgb, var(--blue) 35%, transparent) !important" },
  ".cm-tooltip": { background: "var(--card)", color: "var(--ink)", border: "1px solid var(--line)" },
});
export function makeEditor(parent: HTMLElement, doc: string, label: string, changed: (text: string) => void, run: () => void, language: "typescript" | "sql" = "typescript") {
  return new EditorView({ parent, doc, extensions: [
    Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => (run(), true) }])), basicSetup, keymap.of([indentWithTab]), language === "sql" ? sql({ dialect: PostgreSQL }) : javascript({ typescript: true }),
    syntaxHighlighting(colours), look, EditorView.lineWrapping, EditorView.contentAttributes.of({ "aria-label": `Code: ${label}` }),
    EditorView.updateListener.of((u) => { if (u.docChanged) changed(u.state.doc.toString()); }),
  ] });
}
