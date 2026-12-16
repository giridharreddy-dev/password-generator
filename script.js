import {
  MIN_LENGTH,
  MAX_LENGTH,
  estimateEntropyBits,
  generatePassword
} from './password-core.mjs';

const CLIPBOARD_CLEAR_DELAY_MS = 30_000;
const $ = (id) => document.getElementById(id);

const fields = {
  upper: 'useUppercase',
  lower: 'useLowercase',
  number: 'useNumbers',
  symbol: 'useSymbols'
};

let clearTimerId = null;

function options() {
  return {
    length: Number($('lengthInput').value),
    ...Object.fromEntries(
      Object.entries(fields).map(([key, id]) => [key, $(id).checked])
    ),
    excludeAmbiguous: $('useAmbiguous').checked
  };
}

function feedback(message) {
  $('feedbackMessage').textContent = message;
}

function setPasswordVisibility(visible) {
  $('passwordOutput').type = visible ? 'text' : 'password';
  $('toggleVisibility').textContent = visible ? 'Hide' : 'Show';
  $('toggleVisibility').setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  $('toggleVisibility').setAttribute('aria-pressed', String(visible));
}

function updateThemeUI(theme) {
  const isLight = theme === 'light';
  document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
  $('themeToggle').setAttribute('aria-pressed', String(isLight));
  $('themeToggle').setAttribute(
    'aria-label',
    isLight ? 'Switch to dark theme' : 'Switch to light theme'
  );
}

function setStrengthDisplay(percent, label, info) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  $('strengthLabel').textContent = label;
  $('strengthBar').style.width = `${clamped}%`;
  $('strengthTrack').setAttribute('aria-valuenow', String(clamped));
  $('strengthInfo').textContent = info;
}

function cancelPendingClipboardClear() {
  if (clearTimerId !== null) {
    clearTimeout(clearTimerId);
    clearTimerId = null;
  }
}

async function clearClipboardIfFocused() {
  if (!navigator.clipboard?.writeText || !document.hasFocus()) {
    return false;
  }
  try {
    await navigator.clipboard.writeText('');
    return true;
  } catch {
    return false;
  }
}

function scheduleClipboardClear() {
  cancelPendingClipboardClear();
  clearTimerId = setTimeout(async () => {
    clearTimerId = null;
    if (await clearClipboardIfFocused()) {
      feedback('Clipboard cleared.');
      return;
    }
    window.addEventListener(
      'focus',
      async () => {
        if (await clearClipboardIfFocused()) {
          feedback('Clipboard cleared.');
        }
      },
      { once: true }
    );
  }, CLIPBOARD_CLEAR_DELAY_MS);
}

function generate() {
  try {
    const configuration = options();
    const password = generatePassword(configuration);
    const { bits, selectedCount } = estimateEntropyBits(configuration);

    $('passwordOutput').value = password;
    const label =
      password.length >= 20 && selectedCount >= 3
        ? 'Long & varied'
        : password.length >= 14
          ? 'Moderate length'
          : 'Shorter password';

    setStrengthDisplay(
      (password.length / 32) * 100,
      label,
      `${password.length} characters · ${selectedCount} selected sets · ~${Math.round(bits)} bits pool entropy. Indicator is an approximate estimate, not an audited strength score.`
    );
    feedback('Generated locally. Nothing was sent to a server.');
  } catch (error) {
    $('passwordOutput').value = '';
    setStrengthDisplay(0, '—', 'An indicative estimate, not an audited strength score.');
    feedback(error.message);
  }
}

async function copy(text, targetElement) {
  if (!text) {
    feedback('Generate a password first.');
    return;
  }

  cancelPendingClipboardClear();

  try {
    if (!navigator.clipboard?.writeText) {
      throw new Error('Clipboard API unavailable.');
    }
    await navigator.clipboard.writeText(text);
    if ($('autoClearClipboard').checked) {
      scheduleClipboardClear();
      feedback('Copied to clipboard. Auto-clear scheduled in 30s while this tab stays open.');
    } else {
      feedback('Copied to clipboard.');
    }
  } catch {
    if (targetElement === $('passwordOutput')) {
      setPasswordVisibility(true);
      feedback('Clipboard unavailable. Password revealed and selected — copy it manually.');
    } else {
      feedback('Clipboard unavailable. Batch selected — copy it manually.');
    }
    targetElement.focus();
    targetElement.select();
  }
}

$('generateBtn').addEventListener('click', generate);
$('refreshBtn').addEventListener('click', generate);
$('copyBtn').addEventListener('click', () => copy($('passwordOutput').value, $('passwordOutput')));
$('toggleVisibility').addEventListener('click', () => {
  setPasswordVisibility($('passwordOutput').type === 'password');
});

$('lengthSlider').addEventListener('input', () => {
  $('lengthInput').value = $('lengthSlider').value;
});

$('lengthInput').addEventListener('input', () => {
  const parsed = Number($('lengthInput').value);
  if (Number.isInteger(parsed) && parsed >= MIN_LENGTH && parsed <= MAX_LENGTH) {
    $('lengthSlider').value = String(parsed);
  }
});

$('bulkGenerateBtn').addEventListener('click', () => {
  try {
    const count = Number($('bulkCount').value);
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      throw new Error('Choose a batch size from 1 to 100.');
    }
    $('bulkPasswords').value = Array.from({ length: count }, () =>
      generatePassword(options())
    ).join('\n');
    feedback(`Generated ${count} passwords locally.`);
  } catch (error) {
    $('bulkPasswords').value = '';
    feedback(error.message);
  }
});

$('copyAllBtn').addEventListener('click', () => copy($('bulkPasswords').value, $('bulkPasswords')));

$('downloadBulkBtn').addEventListener('click', () => {
  const batchText = $('bulkPasswords').value;
  if (!batchText) {
    feedback('Generate a batch first.');
    return;
  }

  const url = URL.createObjectURL(new Blob([`${batchText}\n`], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'generated-passwords.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  feedback('Downloaded the batch. Treat that file as sensitive.');
});

$('themeToggle').addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  updateThemeUI(nextTheme);
});

window.addEventListener('pagehide', cancelPendingClipboardClear);

updateThemeUI(document.documentElement.dataset.theme || 'dark');
generate();
