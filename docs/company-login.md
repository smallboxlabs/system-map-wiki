# When a map should open only for people of your company

A map can ask for the login of your company, such as Microsoft Entra ID. Then a link or an invitation still decides who gets in, and besides that, everybody signs in with the account that they have at your company. That does two things:

- **A link in the wrong hands opens nothing.** Whoever finds it has no account there.
- **Whoever leaves the company gets in no more,** twelve hours later at the most, and nobody has to think of it.

Two things have to be done for it, once. Whoever looks after the login tells it that our page exists. And whoever owns the map types one line. You don't need an account with us, and nothing that stands here is a secret.

What this page calls our page is the one at `https://systemmapwiki.me`, where links open. When your organization runs [a hub of its own](https://github.com/smallboxlabs/system-map-wiki-hub), its address stands in the place of that one.

## The address to which people come back

After signing in, the login leads people back to our page. It does that only for addresses that it knows, so it has to know this one:

```
https://systemmapwiki.me/back/<something that belongs to your login alone>
```

Each login has an address of its own there. For Microsoft Entra ID and Google it is written out below. For every other login, the line that the owner of the map types shows it, before it asks for a yes. **It has to be exactly this one, and never one with a `*` in it.** With a `*`, somebody who has a link to your map and runs a login of their own could get in under the name of somebody at your company.

## Microsoft Entra ID

Whoever does this needs the role Application Developer, or one that can do more.

1. Open the [Microsoft Entra admin center](https://entra.microsoft.com), and there **Entra ID**, **App registrations**, **New registration**.
2. As the name, type `System Map Wiki`. People read it when they sign in. Under **Supported account types**, choose **Single tenant only**. Then click on **Register**.
3. The page **Overview** opens. Copy two numbers from there: the **Application (client) ID** and the **Directory (tenant) ID**.
4. Open **Authentication**, then **Add Redirect URI**, and choose **Single-page application**. It can't be **Web**, because then Entra gives a page in a browser no answer. Type this address, with your Directory (tenant) ID in it, and click on **Configure**:

   ```
   https://systemmapwiki.me/back/<Directory (tenant) ID>
   ```

   After that, the choice of platforms comes back. Close it, and the address stands in the list.

Nothing else is needed there: no secret, no certificate, and no tick at the implicit grant. Whoever owns the map types this, with the short name of the map, which `npx system-map-wiki links` says:

```
npx system-map-wiki people 6Tn4GkB --company-login https://login.microsoftonline.com/<Directory (tenant) ID>/v2.0 --client <Application (client) ID>
```

**The first time, Entra asks everybody** whether System Map Wiki may view their basic profile, and keep access to what they have given it. Our page only asks who somebody is. An administrator can say yes for all of them: open **API permissions** in the same registration, and choose **Grant admin consent**. Then [nobody else is asked](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/user-admin-consent-overview). Do the same when people read that an administrator has to approve it.

**When only some people of your company should get in,** there are two ways. Everybody who has an account in your directory can sign in otherwise, and so can guests.

- **At Entra, for all maps at once:** open **Enterprise apps**, then `System Map Wiki`, then **Properties**, and set **Assignment required?** to **Yes**. Under **Users and groups** you add who may sign in. Then an administrator has to [approve it](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/grant-admin-consent) for everybody, as above.
- **For one map, by a group:** in the registration, open **Token configuration**, then **Add groups claim**, and choose **Security groups**. Then type `--only groups=<Object ID of the group>` behind the line above. Entra names no groups when somebody is in more than two hundred. With **Groups assigned to the application** in place of security groups, it names only those that you have assigned there.

## Keycloak

1. In your realm, open **Clients**, then **Create client**. The type is **OpenID Connect**, and as the **Client ID** type `system-map-wiki`.
2. Under **Capability config**, **Client authentication** is off, and **Standard flow** is on. You can switch on **Require PKCE**, too, because our page always uses it. It needs nothing else there.
3. Under **Valid redirect URIs**, type [the address to which people come back](#the-address-to-which-people-come-back). The line below shows it, so whoever owns the map types that one first.
4. Under **Web origins**, type `https://systemmapwiki.me`. Without it, Keycloak gives a page in a browser no answer.

Whoever owns the map types:

```
npx system-map-wiki people 6Tn4GkB --company-login https://keycloak.example.com/realms/your-realm --client system-map-wiki
```

**When only some people of your realm should get in,** let Keycloak say in which groups somebody is:

1. In the client, open **Client scopes**, then `system-map-wiki-dedicated`, then **Configure a new mapper**, and choose **Group Membership**.
2. Type `groups` as the **Name** and as the **Token Claim Name**, switch off **Full group path**, and click on **Save**.
3. Behind the line above, type `--only groups=<name of the group>`.

## Google Workspace

1. Open the [clients of the Google Auth Platform](https://console.cloud.google.com/auth/clients), then **Create client**, and choose **Web application**.
2. Under **Authorized redirect URIs**, type `https://systemmapwiki.me/back/HzuZ43mK2JJ6dzB3yW7jmM`. At Google it is the same one for everybody. Google says that it can take from five minutes to a few hours until it knows a new one.
3. Copy the **Client ID**. Google also shows a secret. Nobody needs it here, so give it to nobody.

Everybody can have an account at Google, so there you also say for whose people the map is. That is the domain of your organization:

```
npx system-map-wiki people 6Tn4GkB --company-login https://accounts.google.com --client <Client ID> --only hd=example.com
```

## Any other login

It can be every one that does these four things:

- it speaks OpenID Connect, and says so at `/.well-known/openid-configuration` behind its address,
- it lets in an app that has no secret, with a code and PKCE. Many call that a public client, or a single-page application,
- it answers a page that comes from `https://systemmapwiki.me`. Many call that an allowed origin,
- it signs with RS256, PS256 or ES256.

Whoever owns the map needs its address, letter by letter as it stands there behind `issuer`, and the name or number that it has given to our page:

```
npx system-map-wiki people 6Tn4GkB --company-login https://login.example.com --client <name or number>
```

With `--only` behind it, that login also has to say something about somebody, such as `--only department=sales`. Several have commas between them.

## Try it before you tell the others

Whoever owns the map doesn't have to sign in, so you see nothing of all this in your own browser. Open one of the links in a private window, and sign in there.

We have tried it ourselves with a real Microsoft Entra ID that we set up with the steps above, in Chrome and with one account. And with a Keycloak, set up in the same way, and a public login for trials, in Chrome, in Firefox and with the engine of Safari on a phone. For groups at Entra and for Google Workspace we follow their own pages, and nobody has told us yet how it went there. When you try it, [tell us](https://github.com/smallboxlabs/system-map-wiki/issues), also when it works.

When it doesn't work, this line takes the login away again, and everything is as it was:

```
npx system-map-wiki people 6Tn4GkB --no-company-login
```

| What somebody reads | What to do |
|---|---|
| The login says that the address doesn't match. At Entra this is `AADSTS50011`, and at Keycloak "Invalid parameter: redirect_uri" | The address to which people come back isn't there, or not letter by letter. The line with `--company-login` shows it before you say yes |
| "… knows you, and it gives this page no answer." | At the login, our page isn't one that runs in a browser. At Entra the address has to stand under **Single-page application**. At Keycloak, look at **Web origins** |
| "… says: Invalid client or Invalid client credentials" | That is Keycloak, and **Client authentication** has to be off |
| "This login calls itself …, and not …" | Type its address as it calls itself. At Entra, it has the number of your directory in it and ends with `/v2.0` |
| "This map is only for people of whom the login says …" | The login doesn't say that about them, or it doesn't send it along. What `--only` asks for has to stand in the ID token. With the button below it they can use another account. Keycloak then shows the name from before, and two arrows beside it lead to another one |
| "Somebody else has signed in for this place on the list before …" | They have another account than the last time, or it isn't their place. Whoever looks after the list invites them to it once more: `npx system-map-wiki people 6Tn4GkB --again "Marta"` |

## What changes for people

- **Whoever opens the map** sees a button in its place. They sign in at your company as usual, and come back to where they wanted to go. That counts for twelve hours, in this browser.
- **Whoever is on the list** can let their computer in, too. They open the map from there and sign in, and then the page asks whether that should count on their computer, too. They say yes once. From then on each sign-in of theirs counts everywhere, on their phone as well.
- **An AI** gets in when the person for whom it works is on the list and has let their computer in like that. With a link alone it doesn't get in, because only a browser can sign in.
- **Nobody gets in with the login alone.** They still need a link, or a place on the list.

Three things stay with you:

- **When whoever owns the map leaves, they still get in.** So give the map to somebody else first: `npx system-map-wiki people 6Tn4GkB --give-to "Marta"`.
- **When you hear that somebody has left, take them off the list all the same.** Then the map gets a new key.
- **What somebody has read until then,** nobody can take back.

Your login hears that somebody uses our page, and not which map they open. Our server checks what your login says, and keeps neither a name nor a mail address. [What stands behind a link](links.md#the-login-of-a-company) says exactly how all of this works.
