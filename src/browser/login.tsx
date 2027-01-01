// The login of a company leads people back to this page. It asks that login who has signed in, and it can be anybody's login, so this page may ask everywhere. That
// is why no map ever opens here: what the login has said goes along to the page of the map, and only that one asks the hub.

import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "./style.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { whatItSaid } from "../links/index.ts";
import { KEEPS_NOTHING, keepAnswer, takeOnTheWay } from "./remembered.ts";

const address = window.location.href;
const { to, asked } = takeOnTheWay() ?? { to: null, asked: null };
window.history.replaceState(null, "", "/login/"); // what the login has sent along is good only once, and nobody should find it in the history of this browser

function ComesBack() {
  const [cannot, setCannot] = useState("");
  useEffect(() => {
    void whatItSaid(address, asked && asked.its).then((said) => {
      if ("cannot" in said) setCannot(said.cannot);
      else if (keepAnswer(asked!.address, { token: said.token, browser: asked!.browser })) window.location.replace(to!);
      else setCannot(KEEPS_NOTHING);
    });
  }, []);
  if (!cannot) return <p role="status">One moment. You are on your way back to the map.</p>;
  return (
    <>
      <h1>You aren't signed in</h1>
      <p role="alert">{cannot}</p>
      {to && (
        <button className="do" onClick={() => window.location.replace(to)}>
          Back to the map
        </button>
      )}
    </>
  );
}

createRoot(document.getElementById("app")!).render(
  <main className="alone">
    <ComesBack />
  </main>,
);
