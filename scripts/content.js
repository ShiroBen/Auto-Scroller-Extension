// main logic for auto-scrolling the page
function autoScroller() {
  // 保持状态在 window 上，避免重复注入出问题
  if (window.__autoScrollerInstalled) return;
  window.__autoScrollerInstalled = true;

  let animationFrameId = null; // indicates scrolling is active
  let speed = 2; // px per frame (approx 60fps)
  let accumulatedScroll = 0; // 累加器，用于处理小于 1px 的滚动

  function start(newSpeed) {
    if (typeof newSpeed === 'number') speed = newSpeed;
    if (animationFrameId) return;
    
    function step() {
      // 如果到达底部则停止
      const scrollHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
      const scrollTop = window.scrollY || window.pageYOffset || document.documentElement.scrollTop;
      const innerH = window.innerHeight || document.documentElement.clientHeight;
      
      if (scrollTop + innerH >= scrollHeight - 1) {
        stop();
        notifyStatus('stopped', 'bottom');
        return;
      }

      // 累加滚动距离
      accumulatedScroll += speed;
      
      // 取整进行实际滚动
      const scrollAmount = Math.floor(accumulatedScroll);
      
      if (scrollAmount >= 1) {
        window.scrollBy({ top: scrollAmount, left: 0, behavior: 'auto' });
        accumulatedScroll -= scrollAmount; // 保留小数部分
      }
      
      animationFrameId = requestAnimationFrame(step);
    }
    
    animationFrameId = requestAnimationFrame(step);
    notifyStatus('started');
  }

  function stop() {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
      notifyStatus('stopped');
    }
  }

  function setSpeed(newSpeed) {
    if (typeof newSpeed === 'number' && newSpeed > 0) {
      speed = newSpeed;
      // keep running at new speed
      notifyStatus('speed', speed);
    }
  }

  function notifyStatus(status, info) {
    // 向扩展发送状态消息（可用于 popup 实时显示）
    try {
      chrome.runtime.sendMessage({ type: 'autoScrollStatus', status, info, speed });
    } catch (e) {
      // ignore if runtime not available
    }
  }

  // 接收来自 popup/background 的消息
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || !msg.action) return;
    if (msg.action === 'start') {
      start(msg.speed);
      sendResponse({ ok: true });
    } else if (msg.action === 'stop') {
      stop();
      sendResponse({ ok: true });
    } else if (msg.action === 'toggle') {
      if (animationFrameId) stop();
      else start(msg.speed);
      sendResponse({ ok: true });
    } else if (msg.action === 'setSpeed') {
      setSpeed(msg.speed);
      sendResponse({ ok: true });
    }
    // 标注异步不需要 keepAlive
  });

  // 监听键盘事件：回车键切换滚动
  document.addEventListener('keydown', (e) => {
    // 避免在输入框或可编辑区域触发
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) {
      return;
    }
    
    if (e.key === 'Enter') {
      // 切换状态
      if (animationFrameId) {
        stop();
      } else {
        start();
      }
    }
  });

  // 暴露调试方法
  window.__autoScroller = { start, stop, setSpeed };
}

autoScroller();