// Types for mammoth's self-contained browser bundle. Same API as the main
// entry; we import the bundle because the main entry pulls in Node modules
// (fs, path, os) that don't exist in the browser.
declare module "mammoth/mammoth.browser.js" {
  // Type-only re-export of mammoth's `export =` declaration (no runtime require).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  import mammoth = require("mammoth");
  export = mammoth;
}
