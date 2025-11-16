// Qwen Prompt Manager - Settings Script
// 处理设置页面的交互和配置保存

class SettingsManager {
  constructor() {
    this.settings = {
      sidebarMode: 'floating', // 'floating' 或 'embedded'
      autoSave: true,
      directOpen: true, // 是否点击扩展图标直接打开侧边栏
      // 可以添加更多设置项
    };
    this.init();
  }

  async init() {
    console.log('Settings: 初始化设置页面');
    await this.loadSettings();
    this.setupEventListeners();
    this.updateUI();
    this.updatePreview();
  }

  async loadSettings() {
    try {
      // 尝试从Chrome存储加载设置
      const result = await chrome.storage.local.get(['qpmSettings']);
      if (result.qpmSettings) {
        this.settings = { ...this.settings, ...result.qpmSettings };
        console.log('Settings: 从存储加载设置', this.settings);
      } else {
        console.log('Settings: 使用默认设置', this.settings);
      }
    } catch (error) {
      console.log('Settings: 使用默认设置', error);
    }
  }

  async saveSettings() {
    try {
      await chrome.storage.local.set({ qpmSettings: this.settings });
      console.log('Settings: 设置已保存', this.settings);
      this.showStatusMessage('设置已保存', 'success');
      return true;
    } catch (error) {
      console.error('Settings: 保存设置失败', error);
      this.showStatusMessage('保存失败，请重试', 'error');
      return false;
    }
  }

  setupEventListeners() {
    // 侧边栏模式选择
    const modeOptions = document.querySelectorAll('#sidebar-mode-options .setting-option');
    modeOptions.forEach(option => {
      option.addEventListener('click', (e) => {
        const mode = option.dataset.mode;
        this.setSidebarMode(mode);
      });
    });

    // 其他设置选项
    const otherOptions = document.querySelectorAll('[data-option]');
    otherOptions.forEach(option => {
      option.addEventListener('click', (e) => {
        const optionType = option.dataset.option;
        this.toggleOption(optionType);
      });
    });

    // 保存按钮
    const saveBtn = document.getElementById('save-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.saveSettings();
      });
    }

    // 重置按钮
    const resetBtn = document.getElementById('reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.resetToDefault();
      });
    }
  }

  setSidebarMode(mode) {
    console.log('Settings: 设置侧边栏模式为', mode);
    this.settings.sidebarMode = mode;
    
    // 更新UI
    this.updateSidebarModeUI();
    this.updatePreview();
    
    // 自动保存（如果启用）
    if (this.settings.autoSave) {
      this.saveSettings();
    }
  }

  toggleOption(optionType) {
    switch (optionType) {
      case 'auto-save':
        this.settings.autoSave = !this.settings.autoSave;
        this.updateOptionUI(optionType);
        if (this.settings.autoSave) {
          this.saveSettings();
        }
        break;
      case 'direct-open':
        this.settings.directOpen = !this.settings.directOpen;
        this.updateOptionUI(optionType);
        if (this.settings.autoSave) {
          this.saveSettings();
        }
        break;
    }
  }

  updateSidebarModeUI() {
    const modeOptions = document.querySelectorAll('#sidebar-mode-options .setting-option');
    modeOptions.forEach(option => {
      const mode = option.dataset.mode;
      if (mode === this.settings.sidebarMode) {
        option.classList.add('active');
      } else {
        option.classList.remove('active');
      }
    });
  }

  updateOptionUI(optionType) {
    const option = document.querySelector(`[data-option="${optionType}"]`);
    if (!option) return;
    
    const isActive = this.settings[optionType.replace('-', '')];
    if (isActive) {
      option.classList.add('active');
    } else {
      option.classList.remove('active');
    }
  }

  updateUI() {
    // 更新侧边栏模式UI
    this.updateSidebarModeUI();
    
    // 更新其他设置UI
    this.updateOptionUI('auto-save');
    this.updateOptionUI('direct-open');
  }

  updatePreview() {
    const previewVisual = document.getElementById('preview-visual');
    const previewOverlay = document.getElementById('preview-overlay');
    
    if (!previewVisual || !previewOverlay) return;
    
    if (this.settings.sidebarMode === 'embedded') {
      // 嵌入模式预览
      previewOverlay.style.position = 'absolute';
      previewOverlay.style.top = '10px';
      previewOverlay.style.left = '10px';
      previewOverlay.style.right = '10px';
      previewOverlay.style.bottom = '10px';
      previewOverlay.style.width = 'auto';
      previewOverlay.style.height = 'auto';
      previewOverlay.style.borderRadius = '4px';
      previewOverlay.textContent = '嵌入侧边栏';
    } else {
      // 悬浮模式预览（默认）
      previewOverlay.style.position = 'absolute';
      previewOverlay.style.top = '0';
      previewOverlay.style.right = '0';
      previewOverlay.style.width = '80px';
      previewOverlay.style.height = '100%';
      previewOverlay.style.borderRadius = '0';
      previewOverlay.textContent = '悬浮侧边栏';
    }
  }

  resetToDefault() {
    if (confirm('确定要重置所有设置为默认值吗？')) {
      this.settings = {
        sidebarMode: 'floating',
        autoSave: true,
        directOpen: true,
      };
      this.updateUI();
      this.updatePreview();
      this.saveSettings();
    }
  }

  showStatusMessage(message, type) {
    const statusDiv = document.getElementById('status-message');
    if (!statusDiv) return;
    
    statusDiv.textContent = message;
    statusDiv.className = `status-message status-message-${type}`;
    statusDiv.classList.add('show');
    
    setTimeout(() => {
      statusDiv.classList.remove('show');
    }, 3000);
  }

  // 获取当前设置（供其他脚本使用）
  getSettings() {
    return this.settings;
  }

  // 获取特定设置（供其他脚本使用）
  getSetting(key) {
    return this.settings[key];
  }
}

// 初始化设置管理器
document.addEventListener('DOMContentLoaded', () => {
  new SettingsManager();
});