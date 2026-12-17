# Password Generator

A local, browser-only password generator built with HTML, CSS, and JavaScript using `crypto.getRandomValues()` rejection sampling, configurable character sets, look-alike exclusion, clipboard auto-clear, and `.txt` batch export.

**Live App:** https://giridharreddy-dev.github.io/password-generator/

## Run Locally

Serve over HTTP (opening `index.html` via `file://` may block ES modules):
```powershell
python -m http.server 5186 --bind 127.0.0.1
# Open http://127.0.0.1:5186/
```

## Checks (`Node.js 20+`)

```powershell
npm run check
npm test
npm run test:coverage
```

## Documentation

See [Security & Privacy Model](docs/SECURITY.md) for Web Crypto CSPRNG details, strict CSP headers, clipboard auto-clear behavior, and batch export handling.
