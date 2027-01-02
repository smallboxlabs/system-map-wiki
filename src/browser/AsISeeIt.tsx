// What somebody can tick beside a link that they give to others: then it says how they see the map.

import { type Looks, whatIsChosen } from "./looks.ts";

export const AsISeeIt = ({ looks, isOn, onChange }: { looks: Looks; isOn: boolean; onChange: (now: boolean) => void }) => (
  <label className="one-of">
    <input type="checkbox" checked={isOn} onChange={(e) => onChange(e.target.checked)} />
    <span>They see it as I do now, {whatIsChosen(looks)}.</span>
  </label>
);
