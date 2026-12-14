import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

// Parse literals and JSX separately so ternaries and optional chaining stay valid.
const issues = [];
for (const root of ["app", "components"]) {
  for (const name of readdirSync(root, { recursive: true })) {
    if (!/\.tsx?$/.test(name)) continue;
    const file = join(root, name);
    const source = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
    );
    function visit(node) {
      if (
        ts.isJsxText(node) ||
        ts.isStringLiteralLike(node) ||
        ts.isTemplateLiteralToken(node)
      ) {
        // Catch damaged separators, contractions, and common UTF-8 decoding errors.
        if (
          /\s\?(?:\s|$)|\w\?(?:s|t|ll|re|d|ve|m)\b|\uFFFD|\u00e2\u20ac|\u00c2\u00b7/i.test(
            node.text,
          )
        ) {
          const { line } = source.getLineAndCharacterOfPosition(
            node.getStart(source),
          );
          issues.push(file + ":" + (line + 1) + " " + node.text.trim());
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}
if (issues.length) throw new Error(issues.join("\n"));
console.log("Page and component copy checks passed.");
