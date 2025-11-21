// Communication logic between popup and content script
document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const speedRange = document.getElementById('speedRange');
  const speedVal = document.getElementById('speedVal');
  const statusText = document.getElementById('statusText');

  // load saved speed
  chrome.storage.local.get({ speed: 2 }, (items) => {
    speedRange.value = items.speed;
    speedVal.textContent = items.speed;
  });

  function sendToActiveTab(message) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs || tabs.length === 0) return;
      const tabId = tabs[0].id;
      
      chrome.tabs.sendMessage(tabId, message, (response) => {
        // 如果 content script 未注入或页面不接收，会有 runtime.lastError
        if (chrome.runtime.lastError) {
          console.log('Content script not found, trying to inject...', chrome.runtime.lastError.message);
          statusText.textContent = 'injecting...';
          
          // 尝试动态注入脚本
          chrome.scripting.executeScript({
            target: { tabId: tabId },
            files: ['scripts/content.js']
          }, () => {
            if (chrome.runtime.lastError) {
              statusText.textContent = 'cannot inject script';
              console.error('Injection failed:', chrome.runtime.lastError.message);
            } else {
              // 注入成功后重试发送消息
              setTimeout(() => {
                chrome.tabs.sendMessage(tabId, message, (resp) => {
                  if (chrome.runtime.lastError) {
                    statusText.textContent = 'retry failed';
                  } else if (resp && resp.ok) {
                    updateStatusFromAction(message.action);
                  }
                });
              }, 100); // 给一点时间让脚本初始化
            }
          });
          return;
        }
        if (response && response.ok) {
          updateStatusFromAction(message.action);
        }
      });
    });
  }

  function updateStatusFromAction(action) {
    if (action === 'start') statusText.textContent = 'started';
    if (action === 'stop') statusText.textContent = 'stopped';
  }

  startBtn.addEventListener('click', () => {
    const speed = Number(speedRange.value);
    chrome.storage.local.set({ speed });
    sendToActiveTab({ action: 'start', speed });
  });

  stopBtn.addEventListener('click', () => {
    sendToActiveTab({ action: 'stop' });
  });

  speedRange.addEventListener('input', () => {
    const s = Number(speedRange.value);
    speedVal.textContent = s;
    // 在用户调整时立即推送速度给页面
    sendToActiveTab({ action: 'setSpeed', speed: s });
    chrome.storage.local.set({ speed: s });
  });

  // 监听来自 content script 的状态消息
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'autoScrollStatus') {
      if (msg.status === 'started') statusText.textContent = 'started';
      else if (msg.status === 'stopped') statusText.textContent = msg.info === 'bottom' ? 'stopped (bottom)' : 'stopped';
      else if (msg.status === 'speed') statusText.textContent = `speed ${msg.speed}`;
    }
  });
});
