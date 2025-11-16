// Qwen Prompt Manager - Background Script

// 监听扩展安装事件
chrome.runtime.onInstalled.addListener(() => {
  console.log('Qwen Prompt Manager 扩展已安装/更新');
});

// 监听标签页更新事件，确保内容脚本在正确页面加载
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // 只在页面完全加载时注入
  if (changeInfo.status === 'complete' && tab.url && tab.url.includes('chat.qwen.ai')) {
    console.log('Qwen: 检测到 Qwen Chat 页面加载完成', tab.url);
    
    // 检查内容脚本是否已注入
    chrome.tabs.sendMessage(tabId, {action: 'ping'}, (response) => {
      if (chrome.runtime.lastError) {
        console.log('Qwen: 内容脚本未响应，可能需要手动注入');
        // 内容脚本应该通过manifest自动注入，这里只是检查
      } else {
        console.log('Qwen: 内容脚本已正常响应');
      }
    });
  }
});

// 处理来自内容脚本的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Background: 收到消息', request, '来自', sender.tab?.url);
  
  if (request.action === 'pong') {
    console.log('Background: 收到内容脚本的pong响应');
  }
  
  return true;
});

// 扩展图标点击事件（已在manifest中配置popup，这里不需要处理）
console.log('Qwen Prompt Manager Background Script 已加载');