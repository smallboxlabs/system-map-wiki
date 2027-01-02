// The clipboard of the computer. A browser hands it to a page only on the computer itself, or when the wiki has an address with https. Elsewhere words
// can be copied as somebody would do it by hand, and a picture can be saved.

/** "place" shows the same words. They are marked there when that is the way to copy them, so somebody can also do it with the keyboard. Words that stand nowhere on the page go through a field, and it is gone at once. */
export async function copyWords(words: string, place?: Element): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(words);
    return true;
  } catch {
    if (!place) return throughAField(words);
    getSelection()?.selectAllChildren(place);
    return document.execCommand("copy");
  }
}

function throughAField(words: string): boolean {
  const was = document.activeElement;
  const field = Object.assign(document.createElement("textarea"), { value: words });
  document.body.append(field);
  field.select();
  const isCopied = document.execCommand("copy");
  field.remove();
  if (was instanceof HTMLElement) was.focus({ preventScroll: true });
  return isCopied;
}

export const takesPictures = () => "clipboard" in navigator && "ClipboardItem" in window;

/** The picture may still be on its way. Safari only wants to hear of it in the same moment in which somebody clicks. */
export async function copyPicture(picture: Promise<HTMLCanvasElement>): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ [PNG]: picture.then(fileOf) })]);
    return true;
  } catch {
    return false;
  }
}

export const savePicture = (picture: HTMLCanvasElement, file: string) => Object.assign(document.createElement("a"), { href: picture.toDataURL(PNG), download: file }).click();

export function saveWords(words: string, file: string): void {
  const address = URL.createObjectURL(new Blob([words], { type: file.endsWith(".txt") ? "text/plain" : "application/octet-stream" })); // otherwise Safari puts an ending of its own behind the name
  Object.assign(document.createElement("a"), { href: address, download: file }).click();
  setTimeout(() => URL.revokeObjectURL(address), 60_000); // a browser can ask somebody first where it should go
}

const PNG = "image/png";
/** It is made at once. The browser's own way, toBlob, waits for a quiet moment, and that can take seconds. */
const fileOf = (picture: HTMLCanvasElement) => new Blob([Uint8Array.from(atob(picture.toDataURL(PNG).split(",")[1]!), (letter) => letter.charCodeAt(0))], { type: PNG });
