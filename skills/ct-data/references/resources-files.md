# Resources, wiki, files, pictures, posts

Marks: see the skill.

## Resources and bookings

- `GET /bookings` needs `resource_ids[]`, without it `400`. [measured 3.136]
- `from` and `to` are both included, and series are split into single dates as for appointments. [measured 3.138]
- ChurchTools announced that `to` will be excluded in future. Ask one day more and cut it off yourself. [documented]
- `statusId`: 1 waits for approval, 2 confirmed, 3 rejected. Without a filter 1 **and** 2 arrive, so a plan of rooms
  shows bookings nobody approved. [documented]
- One resource without the right makes the whole request `403`; `GET /resources` lists what is allowed. [measured 3.136]
- Types (room, object, vehicle) are in `GET /resource/masterdata`. [measured 3.136]
- A booking holds the ID of its creator in `meta.createdPerson`. [measured 3.136]

## Files: two addresses

| | `imageUrl` | `fileUrl` |
|---|---|---|
| Form | `/images/{id}/{hash}` | `/?q=public/filedownload&id=...` |
| For | pictures only | everything |
| Access | **everyone who knows the address** | session and right |

- `imageUrl` works without a login, even if the wiki category forbids access to its files. Tell people before they upload
  something private. [measured 3.136]
- **Without `w` and `h` a picture is 150x150.** One of them alone changes only that side: `?w=1920` gives 1920x150. Always
  send both. [measured 3.136]
- `fit`: `max` or `contain` keep the whole picture, `crop` cuts, `fill` adds borders, `stretch` distorts. Without `fit` it is
  cut. [measured 3.136]
- `fileUrl` with a login token in the header answers `302` and wants a session cookie. [measured 3.137]
- **Without a session `fileUrl` answers `200` with a web page**, not `401`. Check the `Content-Type` before you use the content.
  [measured 3.140]
- Videos have no `imageUrl`. They play in the page with range requests if the viewer may see the wiki category.
  [measured 3.137]
- `blob:` addresses should work for pictures and not for videos, going by the security policy of the page. [assumed]
- The logo is at `/logo` without a login, always 150x150. Follow the redirect and add `w` and `h` to its target.
  [measured 3.136]

## Where an extension keeps files

There is no file storage for extensions. What works is a wiki category of its own:

- `POST /files/wiki_{categoryId}/{pageGuid}` uploads to a page, as `FormData` with the field `files[]` and the CSRF token.
  [measured 3.136]
- Creating the category wants `inMenu` and `fileAccessWithoutPermission` spelled out, or answers `400`. [measured 3.136]
- Take `false` for `fileAccessWithoutPermission`: going by its name, `true` gives the files to people without the right on the
  category. [assumed]
- With `inMenu: false` it is not hidden from editors, but moves to a group "Ausgeblendet". [measured 3.136]
- A page can be read by its title, but only changed by its `guid`. [measured 3.136]
- The list of pages has no pagination, so `getAllPages` of the client fails on it. [measured 3.136]
- Uploading does not make pictures smaller, `max_width` has no effect. Do it in the browser. [measured 3.136]
- `POST /files/attachments/...` answers `200` but the file is gone: it is a temporary place. [measured 3.136]
- Find the category by its stored ID. Its name can be changed by editors. [measured 3.137]

## Posts and formatted text

- `GET /posts?group_ids[]=&limit=` has the newest first. It goes on with `before` and `last_post_identifier`, not with `page`.
  [code]
- Without a login only posts are there that are public in a public group. [measured 3.136]
- `actor.title` is the full name of the author, also for visitors. [measured 3.136]
- Texts from the editor are GitHub Markdown; a mention of a person or group is a link with `ctmd_layout`. [measured 3.137]
- `POST /markdown/convert` turns it into HTML and escapes HTML in the text. It does not know `~~`. [measured 3.138]

People typed these texts. Convert Markdown with a library that does not let HTML through, and allow only `http`, `https`
and `mailto` in links.
