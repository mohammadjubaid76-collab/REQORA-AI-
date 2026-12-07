export interface CopyOutcome {
  success: boolean;
  message: string;
}

export async function copyTextToClipboard(text: string): Promise<CopyOutcome> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return { success: true, message: 'Copied to clipboard.' };
    } catch {
      // Fall through to textarea fallback
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (copied) {
        return { success: true, message: 'Copied to clipboard.' };
      }
    } catch {
      // Fall through to friendly message
    }
  }

  return {
    success: false,
    message: 'Clipboard access is unavailable in this browser context. Please select and copy manually.',
  };
}

export function downloadMarkdownFile(filename: string, content: string): CopyOutcome {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return {
      success: false,
      message: 'File export is unavailable in this browser context. Use Copy brief instead.',
    };
  }

  try {
    const safeName =
      filename
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'reqora-brief';
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeName}.md`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { success: true, message: `Exported ${safeName}.md.` };
  } catch {
    return {
      success: false,
      message: 'Could not export file in this browser context. Use Copy brief instead.',
    };
  }
}

export function triggerBrowserPrint(
  mode: 'print' | 'pdf',
  printFn?: () => void
): CopyOutcome {
  const invokePrint =
    printFn ??
    (typeof window !== 'undefined' && typeof window.print === 'function'
      ? () => window.print()
      : null);

  if (!invokePrint) {
    return {
      success: false,
      message:
        'Browser print dialog is unavailable in this environment. Use Copy brief or Export (.md) instead.',
    };
  }

  try {
    invokePrint();
    return {
      success: true,
      message:
        mode === 'pdf'
          ? 'Print dialog opened — choose "Save as PDF" as the destination to download your brief as a PDF.'
          : 'Print dialog opened with the formatted project brief.',
    };
  } catch {
    return {
      success: false,
      message:
        'Could not open the print dialog in this browser context. Use Copy brief or Export (.md) instead.',
    };
  }
}
