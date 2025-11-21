// background.js — 简单的 service worker，用于接收快捷键或来自其他组件的消息
// 目前保持最小实现，可按需扩展（例如 chrome.commands）
chrome.runtime.onInstalled.addListener(() => {
  console.log('Auto Scroller installed');
});

// 可选：处理来自 popup 的消息并在必要时做转发或记录
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // 目前直接返回成功，实际控制由 popup->content 直连完成
  if (message && message.ping) {
    sendResponse({ pong: true });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "toggle_scroll") {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab || !tab.id) return;

    // 向内容脚本发送切换滚动的消息
    // 忽略 chrome:// 等无法注入脚本的页面产生的错误
    chrome.tabs.sendMessage(tab.id, { action: 'toggle' }, (response) => {
      if (chrome.runtime.lastError) {
        // 可以在这里处理错误，例如 content script 未注入
        // console.log('Content script not ready:', chrome.runtime.lastError.message);
      }
    });
  }
});
