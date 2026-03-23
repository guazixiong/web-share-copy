const MENU_ID = 'copy-share-content';

chrome.runtime.onInstalled.addListener(() => {
  void safelyInitializeExtension('install');
});

chrome.runtime.onStartup.addListener(() => {
  void safelyCreateContextMenu('startup');
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  void handleContextMenuClick(info, tab);
});

async function safelyInitializeExtension(source) {
  try {
    await initializeExtension();
  } catch (error) {
    console.error(`Failed to initialize extension during ${source}.`, error);
  }
}

async function safelyCreateContextMenu(source) {
  try {
    await createContextMenu();
  } catch (error) {
    console.error(`Failed to create context menu during ${source}.`, error);
  }
}

async function handleContextMenuClick(info, tab) {
  if (info.menuItemId !== MENU_ID) {
    return;
  }

  const selectedText = normalizeSelectionText(info.selectionText);

  if (!selectedText) {
    await notifyUser('未检测到选中文本', '请先在网页中选中一段文字后再执行复制。');
    return;
  }

  const pageTitle = normalizeInlineText(tab?.title || '');
  const pageUrl = normalizePageUrl(info.pageUrl || tab?.url || '');

  if (!pageUrl) {
    await notifyUser('当前页面不支持复制', '请在普通 http/https 网页中使用该功能。');
    return;
  }

  if (!Number.isInteger(tab?.id)) {
    await notifyUser('当前页面不支持复制', '无法定位当前活动标签页，请切换到普通网页后重试。');
    return;
  }

  try {
    const payload = {
      selectedText,
      pageTitle,
      pageUrl
    };
    const textContent = formatTextOutput(payload);

    await writeTextInTab(tab.id, textContent);
  } catch (error) {
    console.error('Failed to copy share content.', error);
    await notifyUser('复制失败', error instanceof Error ? error.message : '请重新加载插件后再试。');
  }
}

async function initializeExtension() {
  await createContextMenu();
}

async function createContextMenu() {
  try {
    await chrome.contextMenus.removeAll();
  } catch (error) {
    console.warn('Failed to clear context menus before recreation.', error);
  }

  await chrome.contextMenus.create({
    id: MENU_ID,
    title: '复制分享内容',
    contexts: ['selection']
  });
}

async function writeTextInTab(tabId, text) {
  await executeClipboardScript(tabId, copyTextInPage, [text], '当前页面不支持文字复制，请切换到普通网页后重试。');
}

async function executeClipboardScript(tabId, func, args, unsupportedMessage) {
  try {
    const results = await chrome.scripting.executeScript({
      target: {
        tabId
      },
      func,
      args
    });
    const [result] = results || [];

    if (!result?.result?.ok) {
      throw new Error(result?.result?.error || '复制失败。');
    }
  } catch (error) {
    if (isUnsupportedExecutionError(error)) {
      throw new Error(unsupportedMessage);
    }

    throw normalizeExecutionError(error);
  }
}

function isUnsupportedExecutionError(error) {
  const message = String(error?.message || error || '');

  return [
    'Cannot access',
    'The extensions gallery cannot be scripted',
    'Missing host permission',
    'No tab with id',
    'Cannot find tab',
    'Frame with ID 0 was removed',
    'Cannot attach to this target'
  ].some((fragment) => message.includes(fragment));
}

function normalizeExecutionError(error) {
  if (error instanceof Error) {
    return error;
  }

  return new Error(String(error || '复制失败。'));
}

function copyTextInPage(text) {
  return writeTextToClipboard(text)
    .then(() => ({ ok: true }))
    .catch((error) => ({
      ok: false,
      error: error instanceof Error ? error.message : String(error || '复制失败。')
    }));

  async function writeTextToClipboard(value) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value);
        return;
      } catch (error) {
        console.warn('navigator.clipboard.writeText failed in page context.', error);
      }
    }

    if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
      try {
        const textBlob = new Blob([value], {
          type: 'text/plain'
        });

        await navigator.clipboard.write([
          new ClipboardItem({
            'text/plain': textBlob
          })
        ]);
        return;
      } catch (error) {
        console.warn('navigator.clipboard.write failed in page context.', error);
      }
    }

    if (legacyCopyText(value)) {
      return;
    }

    throw new Error('当前页面不支持写入文字到剪贴板。');
  }

  function legacyCopyText(value) {
    const textArea = document.createElement('textarea');
    textArea.value = value;
    textArea.setAttribute('readonly', '');
    textArea.setAttribute('aria-hidden', 'true');
    textArea.style.position = 'fixed';
    textArea.style.top = '0';
    textArea.style.left = '0';
    textArea.style.width = '1px';
    textArea.style.height = '1px';
    textArea.style.padding = '0';
    textArea.style.border = '0';
    textArea.style.outline = '0';
    textArea.style.boxShadow = 'none';
    textArea.style.background = 'transparent';
    textArea.style.opacity = '0';

    const selection = document.getSelection();
    const originalRanges = selection ? Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index).cloneRange()) : [];
    const activeElement = document.activeElement;

    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    textArea.setSelectionRange(0, textArea.value.length);

    let copied = false;

    try {
      copied = document.execCommand('copy');
    } finally {
      textArea.remove();

      if (selection) {
        selection.removeAllRanges();
        originalRanges.forEach((range) => selection.addRange(range));
      }

      if (activeElement instanceof HTMLElement) {
        activeElement.focus();
      }
    }

    return copied;
  }
}

function formatTextOutput({ selectedText, pageTitle, pageUrl }) {
  const lines = [`“${selectedText}”`];

  if (pageTitle || pageUrl) {
    const titleText = pageTitle ? `《${pageTitle}》` : '《未命名页面》';
    const linkText = pageUrl ? ` (links: ${pageUrl})` : '';
    lines.push('', `${titleText}${linkText}`);
  }

  return lines.join('\n');
}

function normalizeSelectionText(value) {
  return String(value || '')
    .replace(/\r/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeInlineText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePageUrl(value) {
  if (!value) {
    return '';
  }

  try {
    const url = new URL(String(value));
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}
