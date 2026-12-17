# Password Generator — Security & Privacy Architecture

> Detailed cryptographic guarantees, browser policies, clipboard behavior, and limitations moved from `README.md`.

## Cryptographic Generation (`password-core.mjs`)

- **CSPRNG Only:** Uses browser `crypto.getRandomValues()` with `Uint32Array` rejection sampling (zero modulo bias) and Fisher–Yates shuffling; no `Math.random()` fallback exists.
- **Character Guarantees:** Bounded between `8` and `128` characters; at least one character is drawn from every enabled set, with optional exclusion of look-alike characters (`O/0`, `I/l/1`).
- **Entropy Display:** Length/category and pool-entropy indicators provide an approximate estimate rather than an audited password strength score.

## Privacy & Browser Isolation (`index.html`, `script.js`)

- **Strict CSP & Referrer Policy:** `<meta http-equiv="Content-Security-Policy">` enforces `default-src 'none'`, `script-src 'self'`, `style-src 'self'`, and `connect-src 'none'`, paired with `no-referrer`.
- **In-Memory Only:** Generated passwords and batches stay strictly in active tab memory—never sent to any backend or saved in `localStorage`.
- **Clipboard Auto-Clear:** Enabling **Clear clipboard after 30s** schedules automatic clipboard clearing while the tab stays open or regains focus.
- **Batch `.txt` Downloads:** Exported `.txt` files contain plaintext passwords on disk—store securely or delete after use.
