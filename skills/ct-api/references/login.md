# Login, tokens, sessions, CSRF

Marks: see the skill. Versions are ChurchTools versions.

## Which login for which program

| Program | Login |
|---|---|
| An extension inside ChurchTools | none: it runs in the user's session, `/whoami` tells who it is |
| A script or server of the church | header `Authorization: Login <token>` of an own account, no cookies |
| A server that acts for users | OAuth with ChurchTools as the login server; never collect passwords or login tokens |
| A display without a person | own account with very few rights, see "Displays" below |

## Login token

- The header `Authorization: Login <token>` works for `/api` without cookies, so no session can run out. Writing without a
  CSRF token was tried with the store of extensions only. [measured 3.136]
- File downloads (`fileUrl`) and the legacy API answer it with `302`: they need a session cookie. [measured 3.136]
- `POST /api/login/token` with name and password returns a token; a logged-in person reads their own with
  `GET /api/persons/{id}/logintoken`. Nobody else can, not even an admin. [measured 3.136]
- A changed password ends the old token at once. [measured 3.136]

## Displays

A page opened with `?login_token=<token>&user_id=<id>` logs the browser in. It is the only way for a display without a
person, and a weak one: the token is a permanent password and ends up in the browser's settings and history and in server
logs. So:

1. Use an account for displays only, that can read what is shown and nothing else: no persons, no writing.
2. Whoever can reach the device or its settings has the token. If it leaks, change the password of the account.
3. Never use this for a person's own account, and never put such an address in a chat, an e-mail or a repository.

How ChurchTools treats such an address:

- It redirects to the address without the token, so after 24 hours a reload shows the login page. Add the token
  after `#` as well: that part survives the redirect and is not sent to a server. The page can then load itself again
  with the full address. [measured 3.136]
- If the browser is logged in already, there is no redirect and the token stays visible in the address. [measured 3.136]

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
- Changing rights with `/api/permissions/...` needs it too. [measured 3.136]
- Writes to the store of an extension work without it from the same page. [measured 3.136] Do not rely on that: send the
  token with every write that uses a session cookie.
- The JavaScript client fetches and sends it by itself for `FormData` and legacy calls. [code]
- It does not belong on `POST /login`. [code]

## OAuth with ChurchTools as the login server

- Endpoints are `/oauth/authorize` and `/oauth/access_token`; the code flow with PKCE (S256) works. There is no OpenID
  Connect: no discovery document, no public key. [measured 3.136]
- The access token lasts one hour and can be renewed; each renewal replaces the refresh token. [measured 3.136]
- Only the scopes `DEFAULT` and `api` exist. Without `api` the token cannot call `/api`. [measured 3.136]
- There is no public key, so nobody can check the token's signature. [measured 3.136]
- Each user needs the right "login to external system" for this client; administrators seem to have it. [measured 3.136]
- The client secret is shown once and belongs on the server, never in an extension. Names of clients are unique.
  [measured 3.136]
- An existing session is enough for ChurchTools: OAuth cannot make a user type their password again. [measured 3.136]

What your server has to do, since the token proves nothing by itself:

1. Create a random `state` per login, bind it to the browser's session and compare it on the way back. Use PKCE.
2. Take the token only from its own exchange of the code. **Never accept an access token that a browser or app sends**: it
   may have been issued to another program, and would log in its owner.
3. Ask `/api/whoami` with `Authorization: Bearer <token>` **and `X-OnlyAuthenticated: 1`**, and accept only a positive person
   ID. Without the header an invalid token answers `200` as an anonymous person.
4. Keep the tokens on the server and give the browser a session of your own.
