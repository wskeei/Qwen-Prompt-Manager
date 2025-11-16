// Qwen Prompt Manager - Popup Script
// 处理扩展图标点击事件，直接打开侧边栏

(function() {
    'use strict';
    
    // 立即执行，直接打开侧边栏
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
        const currentTab = tabs[0];
        const statusDiv = document.getElementById('status');
        const messageDiv = document.getElementById('message');

        // 检查是否在正确的页面
        if (!currentTab.url.includes('chat.qwen.ai')) {
            statusDiv.textContent = '❌ 无法打开';
            messageDiv.className = 'error';
            messageDiv.textContent = '请在 chat.qwen.ai 页面使用';
            // 错误状态保持3秒后关闭
            setTimeout(function() { 
                window.close(); 
            }, 3000);
            return;
        }

        // 立即发送消息打开侧边栏，无需等待响应
        console.log('Popup: 立即发送toggleSidebar消息到标签页', currentTab.id);
        chrome.tabs.sendMessage(currentTab.id, {action: 'toggleSidebar'}, function(response) {
            // 异步处理响应，但界面可以立即关闭
            if (chrome.runtime.lastError) {
                console.log('Popup: 发送消息失败', chrome.runtime.lastError);
                // 如果失败，显示错误但不阻止用户操作
                statusDiv.textContent = '⚠️ 可能需要刷新';
                messageDiv.className = 'error';
                messageDiv.textContent = '请刷新页面后重试';
                setTimeout(function() { 
                    window.close(); 
                }, 2000);
            } else {
                console.log('Popup: 消息发送成功');
                // 成功时立即关闭，提供流畅体验
                window.close();
            }
        });

        // 大多数情况下立即关闭窗口，提供即时反馈
        setTimeout(function() {
            if (!chrome.runtime.lastError) {
                window.close();
            }
        }, 300);
    });
})();