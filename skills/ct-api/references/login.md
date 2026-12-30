# Login, tokens, sessions, CSRF

Marks: see the skill. Versions are ChurchTools versions.

## Which login for which program

| Program | Login |
|---|---|
| An extension inside ChurchTools | none: it runs in the user's session, `/whoami` tells who it is |
| A script or server of the church | header `Authorization: Login <token>` of an own account, no cookies |
| A server that acts for users | OAuth with ChurchTools as the login server, see the skill `ct-integration`; never collect passwords or login tokens |
| A display without a person | own account with very few rights, see the skill `ct-integration` |

## Login token

- The header `Authorization: Login <token>` works for `/api` without cookies, so no session can run out. Writing without a
  CSRF token was tried with the store of extensions only. [measured 3.136]
- File downloads (`fileUrl`) and the legacy API answer it with `302`: they need a session cookie. [measured 3.136]
- `POST /api/login/token` with name and password returns a token; a logged-in person reads their own with
  `GET /api/persons/{id}/logintoken`. Nobody else can, not even an admin. [measured 3.136]
- A changed password ends the old token at once. [measured 3.136]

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
