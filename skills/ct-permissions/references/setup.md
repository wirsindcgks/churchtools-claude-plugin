# Setup pages and service users

Marks: see the skill.

## Before the first step

Check everything at once and show one list of what is missing. Half a setup is worse than none.

- The person needs the extension's `view` and `create custom category`. Nobody but the super admin has them after an
  installation. [measured 3.137]
- To give rights: "administer persons". To create a group, see it afterwards and delete it again: three more rights in
  `churchgroup`, or "administer groups" for all. [measured 3.137]
- To create an OAuth client: "administer settings". [measured 3.136]
- Whoever creates a category gets all rights on it personally. The setup then works for this person, and for nobody
  else until the roles have their rights. Test with another account. [measured 3.137]

## An order that survives interruptions

Each step first looks whether an earlier run has done it, by the stored ID, and only does what is missing. So a second run
continues and creates nothing twice.

1. Check rights and requirements.
2. Create the category for the setup itself. Whoever has no `view custom category` on all categories (`-1`) does not see one that
   somebody else made, so give or ask for that right first. If one with its name is there already, or two are, show it with everybody who may
   write to it, and go on only when an administrator confirms it: somebody else may have made it.
3. Create the other categories, then create or choose the groups. **Store each ID at once, before the next step.**
4. Look up the numbers of the rights, give them to the roles in one `bulk`, and read them back.
5. Create the service user or OAuth client, if there is one.
6. Test the result the way a user would meet it, with the rights of that role.
7. Write the value that switches the extension on, last.

If a step fails, do not delete automatically: show a list of what was created, with links, and let the person decide. To
replace a group, give the new one its rights first, then change the settings, then take the rights from the old one. An
interruption then leaves a right too many, not a broken app.

Groups, persons and OAuth clients stay in ChurchTools when the extension is deleted, and nobody knows then what belonged to it.
Offer "undo the setup" for **before** that. Check first that the person may also save the settings: deleting the group that
gives them their own rights locks them out halfway.

**Reuse an object by its stored ID only.** If just the name matches, somebody else may have made it: show the group with its
members and let the administrator decide before it gets any rights. A stored ID is only as safe as its category: whoever may
write there can point the setup at their own group. So only administrators may write to the category of the setup, and the
setup names the group before it gives rights.

## Service users and accounts for devices

An account for a program is a normal person with a login name.

- Create it with `POST /persons`. If the church demands privacy fields, they are required here too, and `400` lists them.
  [measured 3.136]
- The same first and last name as somebody else answers `400 Duplicate found`, unless `?force=true`. [measured 3.136]
- A login name (`cmsUserId`) without an e-mail address is enough to log in, and ChurchTools then never writes to the account.
  [measured 3.136]
- Setting the first password of somebody else is only known through the legacy API, which is being switched off. Better let an
  administrator set it in ChurchTools. [measured 3.140]
- Only the account itself can read its login token: log in as it in a fresh session, then `GET /persons/{id}/logintoken`.
  Doing that in the administrator's browser replaces the administrator's session. [measured 3.136]
- It starts with the rights of its status and of the public user. [measured 3.137]

Then:

1. A group of its own for these accounts, with the rights on a role in it, and no other memberships.
2. Only what the program reads or writes, each calendar, group and category by itself, never "all".
3. Look at the **effective** rights with the origins call, not only at those you gave. Warn if more is there.
4. Two ways to stop it: a new password ends the login token, an archived group ends the rights it gave. Rights from the
   status and the public user stay, and rights can go on for a while (see "How fast" in the skill). In an emergency do both.

A program that writes for users has to check itself what each user may do, since ChurchTools only sees the service user. Do not ask
`/permissions/global` with the service account for that: it answers with the rights of the service account. Ask with the user's own
OAuth token, or keep a list of your own on the server.
