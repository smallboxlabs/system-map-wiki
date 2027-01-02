// A map that asks for the login of a company. Here stands where somebody signs in, in the place of the map or above it, with a button that leads there. Afterwards
// they come back to where they were.

import { useEffect } from "react";
import { nameIn } from "../core/index.ts";
import { WhatItIs } from "./About.tsx";
import { Does } from "./asking.tsx";
import type { SignIn, TheirComputer } from "./at-this-link.ts";
import { Back } from "./TakeItAlong.tsx";

const toTheLogin = (goes: SignIn["goes"]) => <Does does="Sign in" ask={() => goes({ withAnother: false })} then={() => {}} />;

/** Nobody has seen anything of this map here yet, or the page was loaded again. "trouble": they have tried, and that was said against it. Then it can be that the login knows them by another account than the one that is meant. */
export const SignInFirst = ({ signIn, trouble }: { signIn: SignIn; trouble: string }) => (
  <main className="alone">
    <h1>Sign in to open this map</h1>
    <p>
      It asks for the login of a company. You sign in at <b>{signIn.at}</b>, and then you come back here. That counts for twelve hours.
    </p>
    {trouble && (
      <p role="alert" className="cannot">
        {trouble}
      </p>
    )}
    <div className="two">
      {toTheLogin(signIn.goes)}
      {trouble && <Does does="Use another account" isQuiet ask={() => signIn.goes({ withAnother: true })} then={() => {}} />}
    </div>
    <p className="quiet">{window.location.host} only checks that you belong there. It keeps neither your name nor your mail address.</p>
    <Back />
    <p>
      <WhatItIs />
    </p>
  </main>
);

/** The map is open here, and the computer that has opened it can't get in yet. "onLeaves" hears that they go there now, and come back. */
export function OnTheirComputer({ computer: { of, until, yes, no }, onLeaves }: { computer: TheirComputer; onLeaves: (isLeaving: boolean) => void }) {
  useEffect(() => {
    const nobodyWaits = window.setTimeout(no, until - Date.now());
    return () => clearTimeout(nobodyWaits);
  }, []);
  return (
    <div className="trouble" role="alert">
      <p>
        This map was opened from the computer of <b>{nameIn(of)}</b>. Should your sign-in count there, too?
      </p>
      <div className="two">
        <button className="do" onClick={() => (onLeaves(true), yes())}>
          Yes, I am {nameIn(of)}
        </button>
        <button className="or" onClick={no}>
          No, only here
        </button>
      </div>
    </div>
  );
}

/**
 * The map is open. Since then the twelve hours have gone by, or its owner has just said that it asks for a login. What they see stays. "onLeaves" hears that they
 * go to the login now, and when nothing comes of that, that they are still here.
 */
export function SignInAgain({ signIn, onLeaves }: { signIn: SignIn; onLeaves: (isLeaving: boolean) => void }) {
  const goes: SignIn["goes"] = async (how) => {
    onLeaves(true);
    const its = await signIn.goes(how);
    if ("cannot" in its) onLeaves(false);
    return its;
  };
  return (
    <div className="trouble" role="alert">
      <p>
        Nothing new comes here, and nothing that you write is sent, until you have signed in at <b>{signIn.at}</b>. That counts for twelve hours. What you have typed waits for you.
      </p>
      {toTheLogin(goes)}
    </div>
  );
}
