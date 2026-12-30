# First skills Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A public plugin with the skills ct-api, ct-extension and ct-design.

**Architecture:** Markdown skills with reference files, one dependency-free Node check, evals as the test of the skills.

**Tech Stack:** Claude Code plugin, Node 24 (`node:test`), GitHub Actions.

**Spec:** docs/superpowers/specs/2026-12-30-churchtools-plugin-design.md

## Global Constraints

- No hooks; no rules on code style, git, tests or ways of working.
- Every top-level bullet in a reference file with a `Marks:` line has a mark. `SKILL.md` mixes facts and advice; its marks
  are checked by people.
- `SKILL.md` at most 20,000 bytes; `description` starts with "Use when" and has at most 1024 characters.
- No instance address, token or personal data.

## Review Focus

- A link to a heading or file with a space or `#anchor`: the check resolves the file part.
- A file with CRLF line ends: same result as with LF.
- An instance address in upper case or with a path: still found.
- `church.tools` addresses that are public (`forum`, `www`) and the placeholder `example`: allowed.
- A reference file no skill links to: reported, since no agent would find it.

## Tasks

- [ ] **1 Check:** `tests/check.test.mjs` first, then `scripts/check.mjs` exporting `checkPlugin(root: string): string[]`
- [ ] **2 Evals:** eleven cases; run them without skills and keep the scores
- [ ] **3 ct-api**, **4 ct-extension** `[security-critical: secrets in bundles]`, **5 ct-design**: write, run its cases, fix
- [ ] **6** README, review gates, pull request
