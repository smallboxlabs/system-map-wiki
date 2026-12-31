import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "./style.css";
import { Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App, Instead } from "./App.tsx";

/** Whatever goes wrong while the page is drawn: somebody reads a sentence, and doesn't sit in front of an empty window. */
class OrASentence extends Component<{ children: ReactNode }, { isBroken: boolean; why: string }> {
  override state = { isBroken: false, why: "" };
  static getDerivedStateFromError = (e: unknown) => ({ isBroken: true, why: e instanceof Error ? e.message : String(e) });
  override render() {
    return this.state.isBroken ? <Instead>Something in this map can't be shown. {this.state.why}</Instead> : this.props.children;
  }
}

createRoot(document.getElementById("app")!).render(
  <OrASentence>
    <App />
  </OrASentence>,
);
