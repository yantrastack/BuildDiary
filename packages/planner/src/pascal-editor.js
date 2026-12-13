// Pascal's editor ships TypeScript source built with stricter compiler flags than this repo; importing it from
// plain JS keeps `tsc` out of its source. pascal-editor.d.ts types the few things we use.
export { Editor, applySceneGraphToEditor, useEditor } from "@pascal-app/editor";
export { builtinPlugin } from "@pascal-app/nodes";
export { loadPlugin } from "@pascal-app/core";
