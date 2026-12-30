# Login, tokens, sessions, CSRF

Marks: see the skill. Versions are ChurchTools versions.

## Which login for which program

| Program | Login |
|---|---|
| An extension inside ChurchTools | none: it runs in the user's session, `/whoami` tells who it is |
| A script or server of the church | header `Authorization: Login <token>` of an own account, no cookies |
| A server that acts for users | OAuth with ChurchTools as the login server; never collect passwords or login tokens |
| A display without a person | own account; open the page with `?login_token=<token>&user_id=<id>` |

## Login token

- The header `Authorization: Login <token>` works on every request, also for writing, without cookies and without a CSRF
  token. It saves the round trip of a session that ran out. [measured 3.136]
- `POST /api/login/token` with name and password returns a token; a logged-in person reads their own with
  `GET /api/persons/{id}/logintoken`. Nobody else can, not even an admin. [measured 3.136]
- A changed password ends the old token at once. [measured 3.136]
- `?login_token=...` on the address of an extension's page logs the browser in and redirects to the address without the
  token. If the browser is logged in already, there is no redirect and the token stays in the address: remove it
  with `history.replaceState`. [measured 3.136]

## Sessions

- A session lasts 24 hours from the login. Using it does not extend it, "Remember me" does not either. Pages that stay
  open need their own way to log in again. [measured 3.136]
- A browser has one ChurchTools session. Two accounts need two profiles. [measured 3.136]
- `POST /api/login` answers with `status`: `success`, or `totp` or `twoFactorSetup` if a second factor is still
  missing. The person ID is there in all three cases, so check `status`, not only the ID. [measured 3.136]
- Each password check through `POST /api/login` opens a session. Limit tries yourself, and never repeat a wrong password
  automatically: what ChurchTools does after many is not known. [assumed]

## CSRF

- Uploads (`FormData`) and the legacy API need the header `CSRF-Token`, from `GET /api/csrftoken`. [measured 3.136]
- Other writes with a session cookie work without it from the same page. Send it anyway if it is easy, since that may
  change. [measured 3.136]
- The JavaScript client fetches and sends it by itself for `FormData` and legacy calls. [code]
- Never send it with `POST /login`. [measured 3.136]

## OAuth with ChurchTools as the login server

- Endpoints are `/oauth/authorize` and `/oauth/access_token`; the code flow with PKCE (S256) works. There is no OpenID
  Connect: no discovery document, no public key. [measured 3.136]
- The access token lasts one hour and can be renewed; each renewal replaces the refresh token. [measured 3.136]
- Only the scopes `DEFAULT` and `api` exist. Without `api` the token cannot call `/api`. [measured 3.136]
- Nobody can check the token's signature, so prove it by calling `/api/whoami` with `Authorization: Bearer <token>`.
  [measured 3.136]
- Each user needs the right "login to external system" for this client; new clients have nobody. [measured 3.136]
- The client secret is shown once and belongs on the server, never in an extension. Names of clients are unique.
  [measured 3.136]
- An existing session is enough for ChurchTools: OAuth cannot make a user type their password again. [measured 3.136]
