// Paints the picture of the map once more, as dots, because that is what a chat takes. It is painted by hand: the server's content policy lets in no
// picture that isn't a file of ours, and a drawing that is loaded as a picture would be one. Every place, colour and letter is read from the page, so
// the copy looks like what somebody sees.

const SHAPES = "rect, path, circle, tspan, text:not(:has(tspan))";
/** Twice as large as on the page, so every word is sharp. No browser on a phone paints more dots than this. */
const LARGER = 2;
const MOST_DOTS = 16_000_000;

export function painted(svg: SVGSVGElement): HTMLCanvasElement {
  const { width, height } = svg.viewBox.baseVal;
  const larger = Math.min(LARGER, Math.sqrt(MOST_DOTS / (width * height)));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(width * larger), height: Math.round(height * larger) });
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = getComputedStyle(document.body).backgroundColor;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.scale(larger, larger);
  for (const shape of svg.querySelectorAll(SHAPES)) paint(pen, shape);
  return canvas;
}

function paint(pen: CanvasRenderingContext2D, shape: Element) {
  const its = getComputedStyle(shape);
  if (its.visibility === "hidden") return;
  const at = (name: string) => Number(shape.getAttribute(name));
  pen.fillStyle = its.fill === "none" ? "transparent" : its.fill;
  if (shape.matches("text, tspan")) {
    pen.font = `${its.fontWeight} ${its.fontSize} ${its.fontFamily}`;
    pen.letterSpacing = its.letterSpacing === "normal" ? "0px" : its.letterSpacing;
    pen.textAlign = its.textAnchor === "middle" ? "center" : "left";
    pen.textRendering = "geometricPrecision";
    return pen.fillText(shape.textContent.trimEnd(), at("x"), at("y"));
  }
  const line = new Path2D(shape.getAttribute("d") ?? "");
  if (shape.matches("rect")) line.roundRect(at("x"), at("y"), at("width"), at("height"), at("rx"));
  if (shape.matches("circle")) line.arc(at("cx"), at("cy"), at("r"), 0, 2 * Math.PI);
  pen.fill(line);
  if (its.stroke === "none") return;
  pen.strokeStyle = its.stroke;
  pen.lineWidth = parseFloat(its.strokeWidth);
  pen.setLineDash(its.strokeDasharray === "none" ? [] : its.strokeDasharray.split(",").map(parseFloat));
  pen.stroke(line);
}
