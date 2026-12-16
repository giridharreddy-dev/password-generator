# Password Generator

A browser-only HTML/CSS/JavaScript tool using `crypto.getRandomValues()` with rejection sampling for unbiased character selection. Choose length and character sets, exclude look-alike characters, optionally auto-clear copied passwords from the clipboard, or generate and download a batch.

Live app: https://giridharreddy-dev.github.io/password-generator/

## Security & Privacy Model

- **Local-only generation**: Passwords and batches stay in tab memory and are never sent to a server or persisted in `localStorage`.
- **Web Crypto CSPRNG**: Uses `crypto.getRandomValues()` with `Uint32Array` rejection sampling and Fisher–Yates shuffling; there is no `Math.random()` fallback.
- **Strict browser policies**: `index.html` ships with a `<meta http-equiv="Content-Security-Policy">` (`default-src 'none'`, `script-src 'self'`, `style-src 'self'`, `connect-src 'none'`) and `no-referrer` policy.
- **Optional clipboard auto-clear**: Enable **Clear clipboard after 30s** to schedule automatic clipboard clearing when the tab stays open or regains focus.
- **Sensitive exports**: Downloaded `.txt` batch files contain plaintext passwords—store or delete them carefully.
- **Approximate indicator**: The length/category and pool-entropy indicator is an estimate, not an audited strength score.

Each selected character set is represented at least once, and generation is bounded to 8–128 characters.

## Run Locally

Serve this folder through a local HTTP server (opening `index.html` via `file://` may block ES modules):

```powershell
python -m http.server 5186 --bind 127.0.0.1
```

Then open `http://127.0.0.1:5186/`.

## Checks

Requires Node.js 20+ (CI runs on Node.js 24):

```powershell
npm run check
npm test
npm run test:coverage
```

GitHub Pages publishes from the `main` branch, and `.github/workflows/checks.yml` runs syntax checks and unit tests with coverage on pushes and pull requests.
