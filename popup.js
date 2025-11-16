// Qwen Prompt Manager - Popup Script
// 处理扩展图标点击事件，直接打开侧边栏

(function() {
    'use strict';
    
    // 检查是否应该直接打开侧边栏还是显示设置
    chrome.storage.local.get(['qpmSettings'], function(result) {
        const settings = result.qpmSettings || {};
        const shouldDirectOpen = settings.directOpen !== false; // 默认直接打开
        
        if (shouldDirectOpen) {
            // 直接打开侧边栏
            openSidebarDirectly();
        } else {
            // 显示设置页面
            showSettingsPage();
        }
    });
    
    function openSidebarDirectly() {
        chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
            const currentTab = tabs[0];
            const statusDiv = document.getElementById('status');
            const messageDiv = document.getElementById('message');

            console.log('Popup: 当前标签页', currentTab.url);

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

            // 首先测试内容脚本是否已加载
            function testConnection() {
                chrome.tabs.sendMessage(currentTab.id, {action: 'ping'}, function(pingResponse) {
                    if (chrome.runtime.lastError) {
                        console.log('Popup: ping失败，内容脚本可能未加载', chrome.runtime.lastError);
                        // 尝试注入内容脚本
                        injectContentScript();
                    } else {
                        console.log('Popup: ping成功，内容脚本已加载');
                        // 内容脚本已加载，直接发送toggle消息
                        sendToggleMessage();
                    }
                });
            }

            // 注入内容脚本
            function injectContentScript() {
                console.log('Popup: 尝试注入内容脚本');
                chrome.scripting.executeScript({
                    target: { tabId: currentTab.id },
                    files: ['content.js']
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log('Popup: 注入内容脚本失败', chrome.runtime.lastError);
                        statusDiv.textContent = '❌ 注入失败';
                        messageDiv.className = 'error';
                        messageDiv.textContent = '扩展注入失败，请刷新页面';
                        setTimeout(function() { 
                            window.close(); 
                        }, 3000);
                    } else {
                        console.log('Popup: 内容脚本注入成功');
                        // 等待一小段时间让内容脚本初始化
                        setTimeout(function() {
                            sendToggleMessage();
                        }, 500);
                    }
                });
            }

            // 发送toggle消息
            function sendToggleMessage() {
                console.log('Popup: 发送toggleSidebar消息到标签页', currentTab.id);
                chrome.tabs.sendMessage(currentTab.id, {action: 'toggleSidebar'}, function(response) {
                    if (chrome.runtime.lastError) {
                        console.log('Popup: 发送消息失败', chrome.runtime.lastError);
                        statusDiv.textContent = '⚠️ 可能需要刷新';
                        messageDiv.className = 'error';
                        messageDiv.textContent = '请刷新页面后重试';
                        setTimeout(function() { 
                            window.close(); 
                        }, 2000);
                    } else {
                        console.log('Popup: 消息发送成功', response);
                        // 成功时立即关闭，提供流畅体验
                        window.close();
                    }
                });
            }

            // 开始连接测试
            testConnection();
        });
    }
    
    function showSettingsPage() {
        // 打开设置页面
        chrome.tabs.create({url: chrome.runtime.getURL('settings.html')});
        window.close();
    }
})();