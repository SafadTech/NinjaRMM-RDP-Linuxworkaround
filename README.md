# NinjaOne Cloud RDP — Linux Workaround

A small browser userscript that makes **NinjaOne Cloud RDP** work from Linux.

On Linux, clicking **Connect** in NinjaOne's Remote Desktop modal does nothing — no
session, no error. This userscript fixes that by intercepting NinjaOne's launch call
and saving a proper `.rdp` file you can open in Remmina or FreeRDP.

> ⚠️ **Unofficial.** This is a community workaround, not affiliated with or endorsed by
> NinjaOne. It only reformats the connection request NinjaOne already generates. If/when
> NinjaOne fixes the underlying bug (see [`docs/BUG-REPORT.md`](docs/BUG-REPORT.md)), this
> won't be needed.

---

## The problem

When you click **Connect**, NinjaOne launches the session by calling the browser's
`window.open()` on an `rdp://` link that carries the full set of RDP connection
directives. That string isn't a valid URL (it contains a space — `full address` — and
`key=value` pairs), so the browser rejects it before any RDP client is invoked. On
Windows the session still launches via the OS's registered RDP handler; on Linux there's
no such handler, so the call simply fails.

Typical console error:

```
Uncaught SyntaxError: Failed to execute 'open' on 'Window':
Unable to open a window with invalid URL 'rdp://full address=s:tun-<region>.ninjarmm.com:<port>&...'
```

## What this does

The userscript replaces `window.open()` on the NinjaOne page. When NinjaOne tries to open
an `rdp://` link, the script captures the full directive string, converts each
`key=value` pair into the `key:type:value` line format used by `.rdp` files, and triggers
a download. Everything else is passed through unchanged. You then open the `.rdp` in your
Linux RDP client — giving you a real, isolated RDP session (not a shared console session
like NinjaOne Remote).

## Requirements

- A **Chromium-based browser** (Chrome, Chromium, Brave, or Edge). Firefox does **not**
  work — it isolates userscripts from the page, so the `window.open` override can't reach
  NinjaOne's code.
- An **RDP client**: Remmina or FreeRDP.
- A **userscript manager**: Tampermonkey or Violentmonkey.

## Installation

1. Install an RDP client (Fedora shown):

   ```bash
   sudo dnf install remmina remmina-plugins-rdp
   # or:  sudo dnf install freerdp
   ```

2. Install a Chromium-based browser if needed:

   ```bash
   sudo dnf install chromium
   ```

3. Add **Tampermonkey** or **Violentmonkey** from the Chrome Web Store.

4. **Enable user scripts** (required on Chromium / Manifest V3): open `chrome://extensions`,
   turn on **Developer mode** (top-right), open the extension's **Details**, and switch on
   **Allow user scripts**. Without this the script installs but can't run on the page.

5. Install [`ninjaone-rdp-fix.user.js`](ninjaone-rdp-fix.user.js): open the userscript
   manager → create a new script → paste the file contents → save. Confirm it's enabled.

6. *(Optional)* Make `.rdp` files open automatically in Remmina:

   ```bash
   xdg-mime default org.remmina.Remmina.desktop application/x-rdp
   ```

## Usage

1. Open the NinjaOne console in your Chromium browser and reload the Devices page.
2. *(Optional check)* In the dev console you should see a `[NinjaRDP fix]` line on load.
3. Open a managed Windows device → click the **Remote Desktop (RDP)** icon → **Connect**.
4. `ninjaone-session.rdp` downloads. Open it with Remmina (or it opens automatically).
5. Authenticate with the target account, e.g. `DOMAIN\user`.

> Each **Connect** generates a fresh, short-lived session tunnel, so a new `.rdp` file is
> produced every time. Connect and open it promptly.

## Troubleshooting

| Symptom | Likely cause | Action |
|---|---|---|
| Connect does nothing; no file | Script not running, or no RDP client installed | Confirm the `[NinjaRDP fix]` line in the console; install Remmina/FreeRDP |
| Script installed but no `[NinjaRDP fix]` line | "Allow user scripts" not enabled (Chromium) | Enable it on the extension **Details** page, then reload |
| Logs "Active" but page still errors | Running in Firefox | Switch to a Chromium-based browser |
| `.rdp` downloads but won't open | No default handler set | Open with Remmina manually, or set the `xdg-mime` default |
| Connection refused / tunnel rejected | Session tunnel expired | Click **Connect** again to generate a fresh tunnel |

## Reporting to NinjaOne

This is a bug in NinjaOne's Cloud RDP launch path. A write-up suitable for their support
team is in [`docs/BUG-REPORT.md`](docs/BUG-REPORT.md) — the cleanest fix on their side is
to download a real `.rdp` file instead of calling `window.open('rdp://…')`.

## License

[MIT](LICENSE).
