import type { EditorView } from "@codemirror/view";
import { Vim } from "@replit/codemirror-vim";

export interface VimCommands {
  /** :q (also :wq and :x) */
  quit: () => void;
  /** :n */
  next?: () => void;
  /** :prev */
  previous?: () => void;
}

const commands = new WeakMap<EditorView, VimCommands>();

// Ex commands are global to the vim plugin: look up the editor they were typed in.
function define(name: string, shortName: string, command: keyof VimCommands) {
  Vim.defineEx(name, shortName, (cm: { cm6: EditorView }) => {
    const run = commands.get(cm.cm6)?.[command];
    // after the plugin closed its command line and gave the focus back to the editor
    if (run) setTimeout(run);
  });
}
define("quit", "q", "quit");
define("wq", "wq", "quit");
define("xit", "x", "quit");
define("next", "n", "next");
define("previous", "prev", "previous");

export function setVimCommands(view: EditorView, handlers: VimCommands) {
  commands.set(view, handlers);
}

/**
 * Registers, macros and a recording that was never stopped are shared by every
 * editor on the page; call this before a new one so it starts clean.
 */
export function clearVimState() {
  Vim.resetVimGlobalState_();
}
