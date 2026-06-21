# Defect Report — NinjaOne Cloud RDP fails to launch on non-Windows browsers

## Summary

Cloud RDP cannot be initiated from a Linux machine (and, by extension, any non-Windows
browser). On clicking **Connect**, the NinjaOne web app calls `window.open()` with a
malformed `rdp://` URL. Browsers reject the malformed URL before any RDP client is
invoked, so no session starts and no user-facing error is shown. The connection
parameters and the session relay are otherwise correct — only the client-side launch
mechanism is at fault.

## Environment

- **Feature:** Cloud RDP (Remote Desktop) launched from the device dashboard
- **Instance region:** EU (console path `/eus/`)
- **Technician OS:** Fedora Linux
- **Browsers tested:** Mozilla Firefox and Chromium (current versions)
- **Target endpoints:** managed Windows workstations and servers
- **Local RDP client present:** yes (Remmina / FreeRDP)

## Steps to reproduce

1. From a Linux machine, sign in to the NinjaOne web console in any browser.
2. Open a managed Windows device.
3. Click the **Remote Desktop (RDP)** icon.
4. In the Remote Desktop modal, click **Connect**.

## Expected vs. actual

- **Expected:** an RDP session opens via the machine's default RDP client.
- **Actual:** nothing happens — no session and no error dialog. The browser console logs
  an exception originating in the NinjaOne application bundle.

## Root cause analysis

The launch routine builds the RDP connection as a string of `.rdp` directives and passes
it to `window.open()` with an `rdp://` prefix. The resulting value is not a syntactically
valid URL: it contains a space (`full address`) and `key=value` pairs. Browsers validate
the argument to `window.open()` and reject malformed URLs before consulting any
external-protocol handler, so the call throws and no session is launched. This occurs in
every browser; on Windows the feature still works because a separate OS-level launch
path/handler is available, but on Linux there is no such fallback.

### Console evidence

**Chromium:**

```
Uncaught SyntaxError: Failed to execute 'open' on 'Window':
Unable to open a window with invalid URL
'rdp://full address=s:tun-<region>.ninjarmm.com:<port>&enablecredsspsupport=...
 &redirectclipboard=i:0&redirectprinters=i:0&redirectsmartcards=i:0&keyboardhook=i:2'
```

**Firefox:**

```
Uncaught DOMException: An invalid or illegal string was specified
  at connect ( .../static/js/<bundle>.js )
```

### The offending value (sanitised)

```
rdp://full address=s:tun-<region>.ninjarmm.com:<ephemeral-port>&enablecredsspsupport=i:1&redirectclipboard=i:0&redirectprinters=i:0&redirectsmartcards=i:0&keyboardhook=i:2
```

## Why it works on Windows but not Linux

On Windows, the `rdp:` scheme and `.rdp` content are ultimately handled by the built-in
Remote Desktop client (`mstsc`), and the platform launch path tolerates the value. On
Linux there is no registered `rdp:` handler and the browser's URL validation rejects the
string outright, so the call never reaches a client.

## Impact

Linux technicians cannot use Cloud RDP at all. NinjaOne Remote works on Linux but is not a
substitute: it attaches to the active console session rather than creating a separate,
private RDP logon.

## Suggested remediation

Any one of the following resolves it:

1. **Generate a real `.rdp` file and download it.** Instead of
   `window.open('rdp://…')`, write the directives as proper `key:type:value` lines with
   CRLF endings to a Blob and trigger a download. The OS then opens it with its default
   RDP client — `mstsc` on Windows, Remmina/FreeRDP on Linux. Standards-compliant and
   cross-platform.
2. **Detect non-Windows clients** and use the `.rdp`-download path for them.
3. **If Linux is intentionally unsupported,** surface a clear message in the Remote
   Desktop modal and document it, rather than failing silently.

> **Minimal fix:** the malformed value is one character per directive away from a valid
> `.rdp` file — replace the first `=` in each `&`-separated pair with `:` and join the
> pairs with CRLF. For example, `full address=s:host` becomes the line
> `full address:s:host`.

## Current workaround

A client-side browser userscript intercepts the `window.open` call and performs exactly
the conversion above, downloading a working `.rdp` file. The fact that the resulting
session connects confirms the relay and connection parameters are correct, and that only
the launch mechanism is defective. This workaround should not be necessary in a supported
product.
