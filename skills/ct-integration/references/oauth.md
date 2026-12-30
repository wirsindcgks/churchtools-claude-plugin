# Login with ChurchTools (OAuth)

Marks: see the skill.

People log in to your program with their ChurchTools account, and it never sees their password.

- Endpoints are `/oauth/authorize` and `/oauth/access_token`; the code flow with PKCE (S256) works. There is no OpenID
  Connect: no discovery document, no public key. [measured 3.136]
- The access token lasts one hour and can be renewed; each renewal replaces the refresh token. [measured 3.139]
- Only the scopes `DEFAULT` and `api` exist. Without `api` the token cannot call `/api`. [measured 3.136]
- There is no public key, so nobody can check the token's signature. [measured 3.136]
- Each user needs the right "login to external system" for this client; administrators seem to have it. [measured 3.136]
- The client secret is shown once and belongs on the server, never in an extension. Names of clients are unique.
  [measured 3.136]
- An existing session is enough for ChurchTools: OAuth cannot make a user type their password again. [measured 3.136]
- Each client has exactly one redirect address. It may be a page of an extension (`/ccm/<key>/...`): `code` and `state`
  arrive there. [measured 3.136]
- Whether a client has a secret is decided when it is created, and a secret cannot be replaced: create a new client.
  [measured 3.136]
- Clients can be created in the settings or with `POST /api/oauthclients`; both need "administer settings". [measured 3.136]
- Without the right "login to external system" for the client the user gets a page with status `500` and "Du bist nicht
  berechtigt ...". [measured 3.136]
- With the scope `api` the program can do **everything** the user can, and the page that asks for consent says so. There is no
  smaller scope that can read groups. [measured 3.136]
- A new password set by an administrator ends neither the access token nor the refresh token. Deleting the client ends both.
  [measured 3.139]
- There is no way to renew silently in a hidden frame, ChurchTools forbids to be framed. A popup keeps its opener.
  [measured 3.136]

What your server has to do, since the token proves nothing by itself:

1. Create a random `state` per login, bind it to the browser's session and compare it on the way back. Use PKCE.
2. Take the token only from its own exchange of the code. **Never accept an access token that a browser or app sends**: it
   may have been issued to another program, and would log in its owner.
3. Ask `/api/whoami` with `Authorization: Bearer <token>` **and `X-OnlyAuthenticated: 1`**, and accept only a positive person
   ID. Without the header an invalid token answers `200` as an anonymous person.
4. Keep the tokens on the server and give the browser a session of your own.
5. Read what you need (person, groups with `groupMemberStatus: "active"`) and then **throw the ChurchTools tokens away**, if the
   program does not act for the user later. A token that is not stored cannot leak.
6. Decide how long your own session lasts. Someone who leaves a group stays logged in with you until you ask again, so keep it
   short or check regularly with the service account.

To test the settings of a client without a browser, send a made-up code to `/oauth/access_token`: `invalid_grant` means ID and
secret are right, `invalid_client` that the secret is wrong, `404` that the client does not exist.

## An extension with its own server

The page has the session of the user, but your server cannot see it. Do not send the login token or anything else from
the page as a proof. Let the page open the OAuth login in a popup after a click, exchange the code **on the server**, and give the
page a short-lived session of your own.

The way back from the popup to the page is where a session can be stolen: any website can open the same popup, and a user who is
logged in to ChurchTools and has agreed once passes it without a click. So:

1. The popup sends its message to the **one configured address** of that ChurchTools (`postMessage(message, origin)`), never to `'*'`
   and never to an address from the request.
2. The page accepts a message only if `event.origin` is the one of your redirect address and `event.source` is the popup it opened.
3. Send a code that works once and for a few seconds, and let the page exchange it for the session. Keep the session in memory, not
   in an address or in `localStorage`.
4. Bind `state` to the browser that started the login, for example with a cookie of your server.
5. The server allows only that ChurchTools as origin (CORS), and checks rights itself with each request. CORS alone does not
   protect the message of the popup.
