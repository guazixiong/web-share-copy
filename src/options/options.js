const DEFAULT_SETTINGS = {
  defaultOutputMode: 'text'
};

initialize();

async function initialize() {
  const { defaultOutputMode } = await chrome.storage.sync.get(DEFAULT_SETTINGS);

  if (defaultOutputMode !== 'text') {
    await chrome.storage.sync.set(DEFAULT_SETTINGS);
  }
}
