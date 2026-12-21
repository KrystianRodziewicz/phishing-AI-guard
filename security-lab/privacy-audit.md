# Privacy audit of the extension

State from 2026-12-21, `main` after PR #26.
We checked `wxt.config.ts`, the built `manifest.json`, the code in `extension/`
and `security-lab/`, and the built code in `.output/chrome-mv3`.

## Short version

The extension does not read passwords or anything you type into forms.
It does not send anything. It saves only a short list of recent checks
in this browser (site without the path, risk level, time).

## What we checked

| Question | Answer | Where |
|---|---|---|
| Which permissions? | only `activeTab`, `scripting` and `storage` | `wxt.config.ts` |
| Access to all pages (`host_permissions`, `<all_urls>`)? | no | manifest |
| Does it read passwords or form values? | no | see the next table |
| Does it send anything? | no | no `fetch`, `XMLHttpRequest`, `sendBeacon` or `WebSocket` in our code |
| Does it save anything? | only the last 20 checks: protocol and host (no path, because tokens can be there, e.g. `/reset-password/abc123`), risk level and time, in `storage.local` of this browser; nothing in incognito; "Clear history" deletes them. Also the on/off state of Learn mode | `extension/lib/history.ts` |
| Can text from a page put HTML into the popup? | no | page text goes through `textContent`, the popup does not use `innerHTML` |
| Does it run on a page without a click? | no, there are no `content_scripts` | `activeTab` works only after you open the extension |

There is one `fetch` in the built code. It is added by Vite (modulepreload)
and it only loads files of the extension itself.

## What it reads when you open the popup

The check starts on its own when you click the extension icon.
Before that the extension has no access to the page.

| What | Code |
|---|---|
| the address of the tab | `extension/lib/active-tab.ts` |
| form structure: is there a password field, `action` and `method` | `collectFormsInPage` |
| text hidden from people and HTML comments, up to 50 texts with 300 characters each | `collectHiddenTextsInPage` |

Login data, the query (`?`) and the fragment (`#`) are removed from the address
before the popup shows it, because tokens can be there.
Form warnings also keep only the host and the path.

Warnings about hidden text are different. They keep up to 120 characters
of that text exactly as it is on the page. It stays inside the popup
and the popup does not show it. History does not save warnings,
so this text is never saved.

## Already fixed

- A script from the WXT template ran on Google pages without a click,
  so Chrome showed access to `*://*.google.com/*`. It is deleted together
  with other template files and the unused `page-info.ts`.

- The address field showed the full address with tokens after `?` and `#`.
  Since PR #15 it shows the cleaned address.
