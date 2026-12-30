# churchtools-claude-plugin

A [Claude Code](https://claude.com/claude-code) plugin for people who build [ChurchTools](https://church.tools) extensions
and integrations. It gives Claude what it would otherwise have to find out by trying things against a ChurchTools
instance: how the platform behaves, how extensions work, and how to design them in the ChurchTools look and feel.

*Kurz auf Deutsch: Wissen über ChurchTools für Claude Code, damit Extensions beim ersten Versuch funktionieren und wie
ChurchTools aussehen. Eigene Programmierregeln bleiben unberührt.*

## Install

In Claude Code:

```
/plugin install churchtools --marketplace wirsindcgks/churchtools-claude-plugin
```

Then start a new session. Claude loads a skill by itself when a task fits; you can also call one, e.g.
`/churchtools:ct-design`.

## What is in it

| Skill | Helps with |
|---|---|
| `ct-api` | Login, limits, and what the answers of the API really mean (an empty list is often a missing right) |
| `ct-extension` | Build, ZIP, install and update without losing data, traps of the boilerplate, testing, optional contract tests against a test instance |
| `ct-design` | Colours, dark mode, layout below the ChurchTools bar, phones, German wording |
| `ct-store` | The key-value store of extensions: limits, data format, conflicts, who can read what |
| `ct-permissions` | Which right is needed for what, giving rights through the API, setup pages, service users |
| `ct-data` | Calendars, events, agendas, songs, groups, persons, bookings, wiki, files and pictures |
| `ct-integration` | Programs outside ChurchTools: service accounts, OAuth login, caching, displays, sync adapters |

| Agent | Does |
|---|---|
| `ct-researcher` | Searches the Academy, forum and public code for how ChurchTools behaves, and says how sure it is |
| `ct-reviewer` | When you ask for it: checks a program for ChurchTools traps and for look and feel, not for code style |

Both agents only read. They have no access to ChurchTools: if something has to be measured, you get the requests and decide
yourself.

## It leaves your rules alone

The plugin holds knowledge about ChurchTools only. It has no hooks and no rules on code style, git, tests or ways of working.
Your own rules win. It recommends the libraries [ct-utils](https://github.com/wirsindcgks/ct-utils) and
[ct-extension-utils](https://github.com/wirsindcgks/ct-extension-utils), but does not need them.

## How sure is a fact?

ChurchTools documents little of this. Most of it was measured by the projects
[ct-pass-store](https://github.com/lub90/ct-pass-store), [ct-radius](https://github.com/lub90/ct-radius),
[Infoscreen Designer](https://github.com/wirsindcgks/churchtools-infoscreen) and Agenda Sync. Each fact has a mark:

| Mark | Meaning |
|---|---|
| `[measured 3.140]` | seen on an instance of that ChurchTools version |
| `[documented]` | said by ChurchTools |
| `[code]` | read in published source code |
| `[assumed]` | not checked |

Found something wrong or outdated? Please open an issue with your ChurchTools version and what you saw, without the
address of your instance, tokens or names.

## Develop

```
node --test tests/*.test.mjs        # tests of the check
node scripts/check.mjs              # links, marks, sizes, private data
claude plugin validate .
claude plugin eval . --no-publish --allow-tools Agent WebSearch WebFetch   # tries the skills, costs tokens
```

## License

MIT, see [LICENSE](LICENSE). This is an independent project. It is not made or endorsed by the makers of ChurchTools.
