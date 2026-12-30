# Displays, kiosks and info screens

Marks: see the skill.

## Login without a person

A page opened with `?login_token=<token>&user_id=<id>` logs the browser in. It is the only way for a display without a
person, and a weak one: the token is a permanent password and ends up in the browser's settings and history and in server
logs. So:

1. Use an account for displays only, that can read what is shown and nothing else: no persons, no writing.
2. Whoever can reach the device or its settings has the token. If it leaks, change the password of the account.
3. Never use this for a person's own account, and never put such an address in a chat, an e-mail or a repository.

## How ChurchTools treats such an address

- It redirects to the address without the token, so after 24 hours a reload shows the login page. Add the token
  after `#` as well: that part survives the redirect and is not sent to a server. The page can then load itself again
  with the full address. [measured 3.136]
- If the browser is logged in already, there is no redirect and the token stays visible in the address. [measured 3.136]
- The address with the token logs in again at every load, also after a restart. [measured 3.136]
- When the session is over, the address without the token shows the login page with status `200`, not the extension.
  [measured 3.136]

## A screen that runs for months

- A session ends 24 hours after the login, whatever the page does. [measured 3.136]
- **A browser has one session for the whole instance.** Somebody who logs in to ChurchTools on the same device replaces the
  account of the display, and the screen then shows what that person may see. [measured 3.136]
- `Cache-Control: no-store` is on the page of an extension, so after a restart without a network the browser has nothing to show.
  [measured 3.137]
- A service worker in the root of the ZIP can control the pages of the extension and answer without a network.
  [measured 3.137]
- After an update of the extension the old files are gone. [measured 3.136]

What follows for the program:

1. Check `/whoami` with **each** round, not only at the start, and show nothing of an account that is not the expected one.
2. Load the whole page again once a day at a quiet time, at a random minute, with the full address. That renews the session and
   gets updates.
3. Show the last good content when a request fails, and a small sign with the time of the last success. Never an empty
   screen, never a raw error. Hide content that is only right at a certain time once it is over.
4. Use a browser profile that survives a restart. A private window forgets caches and service workers.
5. Start with a random delay: after a power cut all screens ask at once.
6. Do the sum for all screens together, see "Limits" in the skill `ct-api`.
7. A public place shows it to everyone: filter internal appointments and names in the program, see the skill `ct-data`. The
   rights of the account are not a filter.
