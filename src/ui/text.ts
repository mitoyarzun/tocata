/** Escape text for the Pango markup of a label. */
export function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** About how many units of a big title fit in one line beside the cover. A small letter is 1 unit. */
const LINE_UNITS = 21;

/** The width of a character: capitals are wider, and CJK characters and emoji are double. */
const units = (char: string) => (char.codePointAt(0)! >= 0x1100 ? 2 : char !== char.toLowerCase() ? 1.3 : 1);

const width = (text: string) => [...text].reduce((sum, char) => sum + units(char), 0);

/**
 * Break a title after the first line. GTK 2 cannot limit a label to two lines,
 * so the screen shows two labels, and the second one ends with "…" when the
 * rest is too long. The second line is empty for a short title.
 */
export function titleLines(title: string): [string, string] {
  if (width(title) <= LINE_UNITS) return [title, ''];
  let end = 0;
  for (const word of title.matchAll(/\S+/g)) {
    const next = word.index + word[0].length;
    if (width(title.slice(0, next)) > LINE_UNITS) break;
    end = next;
  }
  if (end === 0) {
    // The first word alone is too long, or the text has no spaces: break it.
    let used = 0;
    for (const char of title) {
      used += units(char);
      if (used > LINE_UNITS) break;
      end += char.length;
    }
  }
  return [title.slice(0, end).trim(), title.slice(end).trim()];
}
