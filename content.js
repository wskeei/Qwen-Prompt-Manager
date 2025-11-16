// Qwen Prompt Manager - Content Script
class QwenPromptManager {
  constructor() {
    this.sidebar = null;
    this.isOpen = false;
    this.prompts = [];
    this.categories = [];
    this.currentCategory = 'all';
    this.searchTerm = '';
    this.settings = {
      sidebarMode: 'floating' // 'floating' 或 'embedded'
    };
    this.init();
  }

  async init() {
    console.log('QPM: 初始化开始');
    
    // 先加载设置
    await this.loadSettings();
    
    // 确保DOM完全加载
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        this.initializeComponents();
      });
    } else {
      // DOM已加载，直接初始化
      this.initializeComponents();
    }
  }

  async initializeComponents() {
    try {
      console.log('QPM: DOM已就绪，开始初始化组件');
      console.log('QPM: 当前侧边栏模式', this.settings.sidebarMode);
      await this.loadCategories();
      await this.loadPrompts();
      
      if (this.settings.sidebarMode === 'embedded') {
        this.createEmbeddedSidebar();
      } else {
        this.createFloatingSidebar();
      }
      
      this.setupEventListeners();
      this.setupMessageListener();
      console.log('QPM: 初始化完成');
    } catch (error) {
      console.error('QPM: 初始化失败', error);
    }
  }

  async loadSettings() {
    try {
      const result = await chrome.storage.local.get(['qpmSettings']);
      if (result.qpmSettings) {
        this.settings = { ...this.settings, ...result.qpmSettings };
        console.log('QPM: 从存储加载设置', this.settings);
      } else {
        console.log('QPM: 使用默认设置', this.settings);
      }
    } catch (error) {
      console.log('QPM: 使用默认设置', this.settings);
    }
  }

  async loadCategories() {
    try {
      const result = await chrome.storage.local.get(['qwenCategories']);
      const storedCategories = result.qwenCategories;
      if (storedCategories && storedCategories.length > 0) {
        this.categories = this.sortCategoriesWithOtherLast(storedCategories);
      } else {
        // 默认分类
        this.categories = ['写作', '编程', '翻译', '其他'];
        await this.saveCategories();
      }
    } catch (error) {
      console.log('使用localStorage作为备选加载分类');
      const stored = localStorage.getItem('qwenCategories');
      if (stored) {
        this.categories = this.sortCategoriesWithOtherLast(JSON.parse(stored));
      } else {
        this.categories = ['写作', '编程', '翻译', '其他'];
        this.saveCategories();
      }
    }
  }

  sortCategoriesWithOtherLast(categories) {
    // 确保"其他"分类总是在最后
    const otherIndex = categories.indexOf('其他');
    if (otherIndex > -1) {
      const sorted = categories.filter(cat => cat !== '其他');
      sorted.push('其他');
      return sorted;
    }
    return categories;
  }

  async saveCategories() {
    try {
      await chrome.storage.local.set({ qwenCategories: this.categories });
    } catch (error) {
      console.log('使用localStorage作为备选保存分类');
      localStorage.setItem('qwenCategories', JSON.stringify(this.categories));
    }
  }

  async loadPrompts() {
    try {
      const result = await chrome.storage.local.get(['qwenPrompts']);
      this.prompts = result.qwenPrompts || [];
    } catch (error) {
      console.log('使用localStorage作为备选');
      const stored = localStorage.getItem('qwenPrompts');
      this.prompts = stored ? JSON.parse(stored) : [];
    }
  }

  async savePrompts() {
    try {
      await chrome.storage.local.set({ qwenPrompts: this.prompts });
    } catch (error) {
      console.log('使用localStorage作为备选');
      localStorage.setItem('qwenPrompts', JSON.stringify(this.prompts));
    }
  }

  setupMessageListener() {
    // 监听来自popup的消息
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      console.log('QPM: 收到消息', request);
      if (request.action === 'toggleSidebar') {
        console.log('QPM: 收到打开侧边栏请求');
        this.toggleSidebar();
        sendResponse({success: true});
      } else if (request.action === 'ping') {
        console.log('QPM: 收到ping请求');
        sendResponse({action: 'pong'});
      } else if (request.action === 'updateSettings') {
        console.log('QPM: 收到设置更新', request.settings);
        this.updateSettings(request.settings);
        sendResponse({success: true});
      }
      return true;
    });
    console.log('QPM: 消息监听器已设置');
  }

  updateSettings(newSettings) {
    console.log('QPM: 更新设置', newSettings);
    const oldMode = this.settings.sidebarMode;
    this.settings = { ...this.settings, ...newSettings };
    
    // 如果侧边栏模式改变了，需要重新创建侧边栏
    if (oldMode !== this.settings.sidebarMode && this.sidebar) {
      console.log('QPM: 侧边栏模式改变，重新创建侧边栏');
      this.recreateSidebar();
    }
  }

  recreateSidebar() {
    // 保存当前状态
    const wasOpen = this.isOpen;
    
    // 移除现有侧边栏
    if (this.sidebar) {
      if (this.settings.sidebarMode === 'embedded') {
        // 嵌入模式：移除整个容器
        const container = this.sidebar.parentElement;
        if (container && container.classList.contains('qpm-embedded-container')) {
          container.remove();
        }
        // 移除嵌入模式的body类
        document.body.classList.remove('qpm-embedded-mode');
      } else {
        // 悬浮模式：直接移除侧边栏
        this.sidebar.remove();
      }
    }
    
    // 移除嵌入模式的样式
    const embeddedStyle = document.querySelector('style[data-qpm-embedded]');
    if (embeddedStyle) {
      embeddedStyle.remove();
    }
    
    // 根据新模式重新创建侧边栏
    if (this.settings.sidebarMode === 'embedded') {
      this.createEmbeddedSidebar();
    } else {
      this.createFloatingSidebar();
    }
    
    // 重新设置事件监听器
    this.setupEventListeners();
    
    // 恢复之前的状态
    if (wasOpen) {
      this.openSidebar();
    }
  }

  createFloatingSidebar() {
    const sidebar = document.createElement('div');
    sidebar.id = 'qpm-sidebar';
    sidebar.className = 'qpm-sidebar qpm-sidebar-floating';
    sidebar.innerHTML = `
      <div class="qpm-sidebar-header">
        <h3>Prompt 管理器</h3>
        <div class="qpm-header-actions">
          <button id="qpm-import-btn" title="导入">📥</button>
          <button id="qpm-export-btn" title="导出">📤</button>
          <button id="qpm-close-btn" title="关闭">✕</button>
        </div>
      </div>
      
      <div class="qpm-sidebar-content">
        <div class="qpm-search-section">
          <input type="text" id="qpm-search" placeholder="搜索 Prompt..." />
        </div>
        
        <div class="qpm-category-section">
          <div class="qpm-category-header">
            <select id="qpm-category-filter">
              <option value="all">所有分类</option>
              ${this.categories.map(cat => `<option value="${cat}">${cat}</option>`).join('')}
            </select>
            <button id="qpm-manage-categories-btn" title="管理分类">⚙️</button>
          </div>
        </div>
        
        <div class="qpm-prompt-list" id="qpm-prompt-list">
          <!-- Prompt 列表将在这里动态生成 -->
        </div>
        
        <div class="qpm-add-section">
          <button id="qpm-add-btn" class="qpm-add-btn">+ 添加新 Prompt</button>
        </div>
      </div>
      
      <div class="qpm-resize-handle"></div>
    `;
    
    document.body.appendChild(sidebar);
    this.sidebar = sidebar;
    this.updatePromptList();
  }

  createEmbeddedSidebar() {
    // 创建嵌入型侧边栏
    const container = document.createElement('div');
    container.id = 'qpm-embedded-container';
    container.className = 'qpm-embedded-container';
    
    const sidebar = document.createElement('div');
    sidebar.id = 'qpm-sidebar';
    sidebar.className = 'qpm-sidebar qpm-sidebar-embedded';
    sidebar.innerHTML = `
      <div class="qpm-sidebar-header">
        <h3>Prompt 管理器</h3>
        <div class="qpm-header-actions">
          <button id="qpm-import-btn" title="导入">📥</button>
          <button id="qpm-export-btn" title="导出">📤</button>
          <button id="qpm-close-btn" title="关闭">✕</button>
        </div>
      </div>
      
      <div class="qpm-sidebar-content">
        <div class="qpm-search-section">
          <input type="text" id="qpm-search" placeholder="搜索 Prompt..." />
        </div>
        
        <div class="qpm-category-section">
          <div class="qpm-category-header">
            <select id="qpm-category-filter">
              <option value="all">所有分类</option>
              ${this.categories.map(cat => `<option value="${cat}">${cat}</option>`).join('')}
            </select>
            <button id="qpm-manage-categories-btn" title="管理分类">⚙️</button>
          </div>
        </div>
        
        <div class="qpm-prompt-list" id="qpm-prompt-list">
          <!-- Prompt 列表将在这里动态生成 -->
        </div>
        
        <div class="qpm-add-section">
          <button id="qpm-add-btn" class="qpm-add-btn">+ 添加新 Prompt</button>
        </div>
      </div>
    `;
    
    container.appendChild(sidebar);
    
    // 将嵌入容器插入到页面中，通常是主内容区域的旁边
    this.insertEmbeddedContainer(container);
    
    this.sidebar = sidebar;
    this.updatePromptList();
  }

  insertEmbeddedContainer(container) {
    // 尝试找到合适的位置插入嵌入容器
    // 优先寻找主要内容区域，然后在其旁边插入
    
    // 方法1: 寻找常见的聊天容器
    const possibleContainers = [
      '.chat-container',
      '.main-content', 
      '.content-area',
      '#main-content',
      '.conversation-area',
      '.message-container'
    ];
    
    let targetContainer = null;
    for (const selector of possibleContainers) {
      targetContainer = document.querySelector(selector);
      if (targetContainer) {
        console.log('QPM: 找到目标容器', selector);
        break;
      }
    }
    
    if (targetContainer) {
      // 在目标容器旁边插入
      targetContainer.parentNode.insertBefore(container, targetContainer.nextSibling);
    } else {
      // 方法2: 在body的第一个子元素前插入
      const firstChild = document.body.firstChild;
      if (firstChild) {
        document.body.insertBefore(container, firstChild);
      } else {
        document.body.appendChild(container);
      }
    }
    
    // 使用CSS Grid或Flexbox布局来并排显示
    this.setupEmbeddedLayout();
  }

  setupEmbeddedLayout() {
    // 添加CSS类来创建并排布局
    document.body.classList.add('qpm-embedded-mode');
    
    // 创建并注入样式
    const style = document.createElement('style');
    style.textContent = `
      .qpm-embedded-mode {
        display: flex !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      
      .qpm-embedded-mode > *:not(.qpm-embedded-container) {
        flex: 1;
        min-width: 0;
      }
      
      .qpm-embedded-container {
        width: 400px;
        min-width: 400px;
        background: #ffffff;
        border-left: 1px solid #e9ecef;
        box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
        position: relative;
        z-index: 100;
      }
      
      .qpm-sidebar-embedded {
        position: static !important;
        width: 100% !important;
        height: 100vh !important;
        right: auto !important;
        box-shadow: none !important;
        border-radius: 0 !important;
      }
      
      .qpm-sidebar-embedded .qpm-resize-handle {
        display: none;
      }
    `;
    document.head.appendChild(style);
  }

  setupEventListeners() {
    // 安全地添加事件监听器，确保元素存在
    const safeAddListener = (id, event, handler) => {
      const element = document.getElementById(id);
      if (element) {
        element.addEventListener(event, handler);
      } else {
        console.warn(`QPM: 元素 ${id} 未找到，跳过事件监听器设置`);
      }
    };

    // 关闭按钮
    safeAddListener('qpm-close-btn', 'click', () => {
      this.closeSidebar();
    });

    // 搜索功能
    safeAddListener('qpm-search', 'input', (e) => {
      this.searchTerm = e.target.value;
      this.updatePromptList();
    });

    // 分类筛选
    safeAddListener('qpm-category-filter', 'change', (e) => {
      this.currentCategory = e.target.value;
      this.updatePromptList();
    });

    // 管理分类
    safeAddListener('qpm-manage-categories-btn', 'click', () => {
      this.showCategoryManagementModal();
    });

    // 添加新Prompt
    safeAddListener('qpm-add-btn', 'click', () => {
      this.showAddPromptModal();
    });

    // 导入导出
    safeAddListener('qpm-import-btn', 'click', () => {
      this.showImportModal();
    });

    safeAddListener('qpm-export-btn', 'click', () => {
      this.showExportModal();
    });

    // 拖拽调整宽度
    this.setupResizeHandle();
  }

  setupResizeHandle() {
    const handle = this.sidebar.querySelector('.qpm-resize-handle');
    if (!handle) {
      console.warn('QPM: 拖拽手柄未找到，跳过拖拽功能设置');
      return;
    }
    
    let isResizing = false;

    handle.addEventListener('mousedown', (e) => {
      isResizing = true;
      document.body.style.cursor = 'ew-resize';
    });

    document.addEventListener('mousemove', (e) => {
      if (!isResizing) return;
      const newWidth = window.innerWidth - e.clientX;
      this.sidebar.style.width = Math.max(300, Math.min(600, newWidth)) + 'px';
    });

    document.addEventListener('mouseup', () => {
      isResizing = false;
      document.body.style.cursor = 'default';
    });
  }

  toggleSidebar() {
    console.log('QPM: 切换侧边栏，当前状态:', this.isOpen, '模式:', this.settings.sidebarMode);
    if (this.isOpen) {
      this.closeSidebar();
    } else {
      this.openSidebar();
    }
  }

  openSidebar() {
    console.log('QPM: 打开侧边栏', this.settings.sidebarMode, '模式');
    
    if (this.settings.sidebarMode === 'embedded') {
      // 嵌入模式：直接显示，不需要动画
      this.sidebar.style.display = 'block';
      // 确保父容器也显示
      const container = this.sidebar.parentElement;
      if (container && container.classList.contains('qpm-embedded-container')) {
        container.style.display = 'block';
      }
    } else {
      // 悬浮模式：使用CSS动画
      this.sidebar.classList.add('open');
    }
    
    this.isOpen = true;
  }

  closeSidebar() {
    console.log('QPM: 关闭侧边栏', this.settings.sidebarMode, '模式');
    
    if (this.settings.sidebarMode === 'embedded') {
      // 嵌入模式：直接隐藏
      this.sidebar.style.display = 'none';
      // 确保父容器也隐藏
      const container = this.sidebar.parentElement;
      if (container && container.classList.contains('qpm-embedded-container')) {
        container.style.display = 'none';
      }
    } else {
      // 悬浮模式：使用CSS动画
      this.sidebar.classList.remove('open');
    }
    
    this.isOpen = false;
  }

  updatePromptList() {
    const listContainer = document.getElementById('qpm-prompt-list');
    const filteredPrompts = this.getFilteredPrompts();

    if (filteredPrompts.length === 0) {
      listContainer.innerHTML = '<div class="qpm-empty-state">暂无 Prompt</div>';
      return;
    }

    listContainer.innerHTML = filteredPrompts.map(prompt => `
      <div class="qpm-prompt-item" data-id="${prompt.id}">
        <div class="qpm-prompt-header">
          <h4 class="qpm-prompt-title">${this.escapeHtml(prompt.title)}</h4>
          <div class="qpm-prompt-actions">
            <button class="qpm-insert-btn" title="插入到输入框">插入</button>
            <button class="qpm-edit-btn" title="编辑">✏️</button>
            <button class="qpm-delete-btn" title="删除">🗑️</button>
          </div>
        </div>
        <div class="qpm-prompt-preview">${this.escapeHtml(prompt.content.substring(0, 30))}...</div>
        <div class="qpm-prompt-category">${prompt.category || '其他'}</div>
      </div>
    `).join('');

    // 添加事件监听器
    listContainer.querySelectorAll('.qpm-insert-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const promptId = e.target.closest('.qpm-prompt-item').dataset.id;
        this.insertPrompt(promptId);
      });
    });

    listContainer.querySelectorAll('.qpm-edit-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const promptId = e.target.closest('.qpm-prompt-item').dataset.id;
        this.showEditPromptModal(promptId);
      });
    });

    listContainer.querySelectorAll('.qpm-delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const promptId = e.target.closest('.qpm-prompt-item').dataset.id;
        this.deletePrompt(promptId);
      });
    });
  }

  getFilteredPrompts() {
    return this.prompts.filter(prompt => {
      const matchesSearch = prompt.title.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
                           prompt.content.toLowerCase().includes(this.searchTerm.toLowerCase());
      const matchesCategory = this.currentCategory === 'all' || prompt.category === this.currentCategory;
      return matchesSearch && matchesCategory;
    });
  }

  async insertPrompt(promptId) {
    const prompt = this.prompts.find(p => p.id === promptId);
    if (!prompt) return;

    const input = document.querySelector('#chat-input');
    if (!input) {
      this.showToast('未找到输入框', 'error');
      return;
    }

    // 添加动画效果
    const insertBtn = event.target;
    insertBtn.style.transform = 'scale(0.95)';
    setTimeout(() => {
      insertBtn.style.transform = 'scale(1)';
    }, 150);

    // 插入逻辑
    if (input.value.trim() === '') {
      input.value = prompt.content;
    } else {
      input.value += '\n' + prompt.content;
    }

    // 触发输入事件以更新输入框状态
    input.dispatchEvent(new Event('input', { bubbles: true }));
    
    // 聚焦输入框
    input.focus();
    
    this.showToast('Prompt 已插入', 'success');
  }

  showAddPromptModal() {
    const modal = this.createModal('添加新 Prompt', '', '', '其他');
    document.body.appendChild(modal);
  }

  showEditPromptModal(promptId) {
    const prompt = this.prompts.find(p => p.id === promptId);
    if (!prompt) return;

    const modal = this.createModal('编辑 Prompt', prompt.title, prompt.content, prompt.category, promptId);
    document.body.appendChild(modal);
  }

  createModal(title, defaultTitle = '', defaultContent = '', defaultCategory = '其他', promptId = null) {
    const modal = document.createElement('div');
    modal.className = 'qpm-modal';
    modal.innerHTML = `
      <div class="qpm-modal-content">
        <div class="qpm-modal-header">
          <h3>${title}</h3>
          <button class="qpm-modal-close">✕</button>
        </div>
        <div class="qpm-modal-body">
          <div class="qpm-form-group">
            <label>标题：</label>
            <input type="text" id="qpm-modal-title" value="${this.escapeHtml(defaultTitle)}" placeholder="请输入标题" />
          </div>
          <div class="qpm-form-group">
            <label>分类：</label>
            <select id="qpm-modal-category">
              ${this.categories.map(cat => 
                `<option value="${cat}" ${cat === defaultCategory ? 'selected' : ''}>${cat}</option>`
              ).join('')}
            </select>
          </div>
          <div class="qpm-form-group">
            <label>内容：</label>
            <textarea id="qpm-modal-content" placeholder="请输入 Prompt 内容">${this.escapeHtml(defaultContent)}</textarea>
          </div>
        </div>
        <div class="qpm-modal-footer">
          <button id="qpm-modal-cancel" class="qpm-btn qpm-btn-secondary">取消</button>
          <button id="qpm-modal-save" class="qpm-btn qpm-btn-primary">保存</button>
        </div>
      </div>
    `;

    // 事件监听器
    modal.querySelector('.qpm-modal-close').addEventListener('click', () => {
      modal.remove();
    });

    modal.querySelector('#qpm-modal-cancel').addEventListener('click', () => {
      modal.remove();
    });

    modal.querySelector('#qpm-modal-save').addEventListener('click', async () => {
      const title = modal.querySelector('#qpm-modal-title').value.trim();
      const content = modal.querySelector('#qpm-modal-content').value.trim();
      const category = modal.querySelector('#qpm-modal-category').value;

      if (!title || !content) {
        this.showToast('请填写标题和内容', 'error');
        return;
      }

      if (promptId) {
        // 编辑现有Prompt
        const index = this.prompts.findIndex(p => p.id === promptId);
        if (index !== -1) {
          this.prompts[index] = { ...this.prompts[index], title, content, category };
        }
      } else {
        // 添加新Prompt
        const newPrompt = {
          id: Date.now().toString(),
          title,
          content,
          category,
          createdAt: new Date().toISOString()
        };
        this.prompts.push(newPrompt);
      }

      await this.savePrompts();
      this.updatePromptList();
      modal.remove();
      this.showToast('保存成功', 'success');
    });

    return modal;
  }

  async deletePrompt(promptId) {
    if (!confirm('确定要删除这个 Prompt 吗？')) return;

    this.prompts = this.prompts.filter(p => p.id !== promptId);
    await this.savePrompts();
    this.updatePromptList();
    this.showToast('已删除', 'success');
  }

  showImportModal() {
    const modal = document.createElement('div');
    modal.className = 'qpm-modal';
    modal.innerHTML = `
      <div class="qpm-modal-content">
        <div class="qpm-modal-header">
          <h3>导入 Prompt</h3>
          <button class="qpm-modal-close">✕</button>
        </div>
        <div class="qpm-modal-body">
          <div class="qpm-form-group">
            <label>粘贴文本（每行一个或使用 --- 分隔）：</label>
            <textarea id="qpm-import-text" placeholder="请输入要导入的 Prompt 内容&#10;格式1：每行一个 Prompt&#10;格式2：使用 --- 分隔多个 Prompt&#10;格式3：标题: 内容（每行一个）"></textarea>
          </div>
          <div class="qpm-form-group">
            <label>或上传文件：</label>
            <input type="file" id="qpm-import-file" accept=".txt,.md" />
          </div>
        </div>
        <div class="qpm-modal-footer">
          <button id="qpm-import-cancel" class="qpm-btn qpm-btn-secondary">取消</button>
          <button id="qpm-import-confirm" class="qpm-btn qpm-btn-primary">导入</button>
        </div>
      </div>
    `;

    modal.querySelector('.qpm-modal-close').addEventListener('click', () => {
      modal.remove();
    });

    modal.querySelector('#qpm-import-cancel').addEventListener('click', () => {
      modal.remove();
    });

    modal.querySelector('#qpm-import-confirm').addEventListener('click', async () => {
      const textInput = modal.querySelector('#qpm-import-text').value;
      const fileInput = modal.querySelector('#qpm-import-file');

      if (textInput.trim()) {
        await this.importFromText(textInput);
      } else if (fileInput.files.length > 0) {
        await this.importFromFile(fileInput.files[0]);
      } else {
        this.showToast('请输入文本或选择文件', 'error');
        return;
      }

      modal.remove();
    });

    document.body.appendChild(modal);
  }

  showExportModal() {
    const modal = document.createElement('div');
    modal.className = 'qpm-modal';
    modal.innerHTML = `
      <div class="qpm-modal-content">
        <div class="qpm-modal-header">
          <h3>导出 Prompt</h3>
          <button class="qpm-modal-close">✕</button>
        </div>
        <div class="qpm-modal-body">
          <div class="qpm-form-group">
            <label>选择导出格式：</label>
            <select id="qpm-export-format">
              <option value="txt">纯文本（每行一个）</option>
              <option value="markdown">Markdown（带标题）</option>
              <option value="json">JSON（完整元数据）</option>
            </select>
          </div>
        </div>
        <div class="qpm-modal-footer">
          <button id="qpm-export-cancel" class="qpm-btn qpm-btn-secondary">取消</button>
          <button id="qpm-export-confirm" class="qpm-btn qpm-btn-primary">导出</button>
        </div>
      </div>
    `;

    modal.querySelector('.qpm-modal-close').addEventListener('click', () => {
      modal.remove();
    });

    modal.querySelector('#qpm-export-cancel').addEventListener('click', () => {
      modal.remove();
    });

    modal.querySelector('#qpm-export-confirm').addEventListener('click', () => {
      const format = modal.querySelector('#qpm-export-format').value;
      this.exportPrompts(format);
      modal.remove();
    });

    document.body.appendChild(modal);
  }

  async importFromText(text) {
    const lines = text.split('\n').filter(line => line.trim());
    const newPrompts = [];

    // 尝试不同的解析格式
    if (text.includes('---')) {
      // 使用 --- 分隔的格式
      const blocks = text.split('---').filter(block => block.trim());
      blocks.forEach(block => {
        const lines = block.trim().split('\n');
        if (lines.length > 0) {
          const title = lines[0].trim();
          const content = lines.slice(1).join('\n').trim();
          if (title && content) {
            newPrompts.push({
              id: Date.now().toString() + Math.random(),
              title,
              content,
              category: '其他',
              createdAt: new Date().toISOString()
            });
          }
        }
      });
    } else if (lines.some(line => line.includes(':'))) {
      // 标题: 内容的格式
      lines.forEach(line => {
        const parts = line.split(':');
        if (parts.length >= 2) {
          const title = parts[0].trim();
          const content = parts.slice(1).join(':').trim();
          if (title && content) {
            newPrompts.push({
              id: Date.now().toString() + Math.random(),
              title,
              content,
              category: '其他',
              createdAt: new Date().toISOString()
            });
          }
        }
      });
    } else {
      // 每行一个的格式
      lines.forEach(line => {
        if (line.trim()) {
          newPrompts.push({
            id: Date.now().toString() + Math.random(),
            title: line.trim().substring(0, 30) + (line.length > 30 ? '...' : ''),
            content: line.trim(),
            category: '其他',
            createdAt: new Date().toISOString()
          });
        }
      });
    }

    if (newPrompts.length > 0) {
      this.prompts = [...this.prompts, ...newPrompts];
      await this.savePrompts();
      this.updatePromptList();
      this.showToast(`成功导入 ${newPrompts.length} 个 Prompt`, 'success');
    } else {
      this.showToast('未找到有效的 Prompt 内容', 'error');
    }
  }

  async importFromFile(file) {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target.result;
      await this.importFromText(content);
    };
    reader.readAsText(file);
  }

  exportPrompts(format) {
    let content = '';
    let filename = '';
    let mimeType = '';

    switch (format) {
      case 'txt':
        content = this.prompts.map(p => p.content).join('\n');
        filename = 'qwen-prompts.txt';
        mimeType = 'text/plain';
        break;
      
      case 'markdown':
        content = this.prompts.map(p => `## ${p.title}\n${p.content}\n`).join('\n');
        filename = 'qwen-prompts.md';
        mimeType = 'text/markdown';
        break;
      
      case 'json':
        content = JSON.stringify(this.prompts, null, 2);
        filename = 'qwen-prompts.json';
        mimeType = 'application/json';
        break;
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    this.showToast('导出成功', 'success');
  }

  showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `qpm-toast qpm-toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('show');
    }, 10);

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => {
        toast.remove();
      }, 300);
    }, 2000);
  }

  showCategoryManagementModal() {
    const modal = document.createElement('div');
    modal.className = 'qpm-modal';
    modal.innerHTML = `
      <div class="qpm-modal-content">
        <div class="qpm-modal-header">
          <h3>管理分类</h3>
          <button class="qpm-modal-close">✕</button>
        </div>
        <div class="qpm-modal-body">
          <div class="qpm-form-group">
            <label>当前分类（拖拽可调整顺序）：</label>
            <div class="qpm-categories-list" id="qpm-categories-list">
              ${this.categories.map((cat, index) => `
                <div class="qpm-category-item ${cat === '其他' ? 'qpm-category-item-other' : ''}" data-category="${cat}" data-index="${index}">
                  <span class="qpm-category-drag-handle" title="拖拽排序">⋮⋮</span>
                  <span class="qpm-category-name">${cat}</span>
                  <div class="qpm-category-actions">
                    <button class="qpm-edit-category-btn" title="编辑">✏️</button>
                    ${cat !== '其他' ? '<button class="qpm-delete-category-btn" title="删除">🗑️</button>' : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="qpm-form-group">
            <label>添加新分类：</label>
            <div class="qpm-add-category-form">
              <input type="text" id="qpm-new-category-name" placeholder="输入新分类名称" />
              <button id="qpm-add-category-btn" class="qpm-btn qpm-btn-primary">添加</button>
            </div>
          </div>
        </div>
        <div class="qpm-modal-footer">
          <button id="qpm-category-close" class="qpm-btn qpm-btn-secondary">关闭</button>
        </div>
      </div>
    `;

    this.setupCategoryModalEvents(modal);
    this.setupDragAndDrop(modal);
    document.body.appendChild(modal);
  }

  setupCategoryModalEvents(modal) {
    // 关闭按钮
    modal.querySelector('.qpm-modal-close').addEventListener('click', () => {
      modal.remove();
    });

    modal.querySelector('#qpm-category-close').addEventListener('click', () => {
      modal.remove();
    });

    // 添加新分类
    modal.querySelector('#qpm-add-category-btn').addEventListener('click', async () => {
      const input = modal.querySelector('#qpm-new-category-name');
      const newCategory = input.value.trim();
      
      if (!newCategory) {
        this.showToast('请输入分类名称', 'error');
        return;
      }

      if (this.categories.includes(newCategory)) {
        this.showToast('分类已存在', 'error');
        return;
      }

      this.categories.push(newCategory);
      await this.saveCategories();
      this.updateCategoryFilter();
      this.showCategoryManagementModal(); // 刷新模态框
      this.showToast('分类添加成功', 'success');
    });

    // 编辑分类
    modal.querySelectorAll('.qpm-edit-category-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const categoryItem = e.target.closest('.qpm-category-item');
        const categoryName = categoryItem.dataset.category;
        this.showEditCategoryModal(categoryName, modal);
      });
    });

    // 删除分类
    modal.querySelectorAll('.qpm-delete-category-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const categoryItem = e.target.closest('.qpm-category-item');
        const categoryName = categoryItem.dataset.category;
        await this.deleteCategory(categoryName);
        this.showCategoryManagementModal(); // 刷新模态框
      });
    });
  }

  showEditCategoryModal(oldName, parentModal) {
    const modal = document.createElement('div');
    modal.className = 'qpm-modal';
    modal.innerHTML = `
      <div class="qpm-modal-content">
        <div class="qpm-modal-header">
          <h3>编辑分类</h3>
          <button class="qpm-modal-close">✕</button>
        </div>
        <div class="qpm-modal-body">
          <div class="qpm-form-group">
            <label>分类名称：</label>
            <input type="text" id="qpm-edit-category-name" value="${oldName}" placeholder="输入分类名称" />
          </div>
        </div>
        <div class="qpm-modal-footer">
          <button id="qpm-edit-category-cancel" class="qpm-btn qpm-btn-secondary">取消</button>
          <button id="qpm-edit-category-save" class="qpm-btn qpm-btn-primary">保存</button>
        </div>
      </div>
    `;

    modal.querySelector('.qpm-modal-close').addEventListener('click', () => {
      modal.remove();
    });

    modal.querySelector('#qpm-edit-category-cancel').addEventListener('click', () => {
      modal.remove();
    });

    modal.querySelector('#qpm-edit-category-save').addEventListener('click', async () => {
      const newName = modal.querySelector('#qpm-edit-category-name').value.trim();
      
      if (!newName) {
        this.showToast('请输入分类名称', 'error');
        return;
      }

      if (this.categories.includes(newName)) {
        this.showToast('分类名称已存在', 'error');
        return;
      }

      // 更新分类名称
      const index = this.categories.indexOf(oldName);
      if (index !== -1) {
        this.categories[index] = newName;
        
        // 更新所有使用该分类的prompt
        this.prompts.forEach(prompt => {
          if (prompt.category === oldName) {
            prompt.category = newName;
          }
        });

        await this.saveCategories();
        await this.savePrompts();
        this.updateCategoryFilter();
        
        modal.remove();
        parentModal.remove();
        this.updatePromptList();
        this.showToast('分类更新成功', 'success');
      }
    });

    document.body.appendChild(modal);
  }

  async deleteCategory(categoryName) {
    if (categoryName === '其他') {
      this.showToast('不能删除默认分类"其他"', 'error');
      return;
    }

    if (!confirm(`确定要删除分类"${categoryName}"吗？该分类下的所有 Prompt 将自动归类到"其他"。`)) {
      return;
    }

    // 将该分类下的所有prompt归类到"其他"
    this.prompts.forEach(prompt => {
      if (prompt.category === categoryName) {
        prompt.category = '其他';
      }
    });

    // 从分类列表中删除
    this.categories = this.categories.filter(cat => cat !== categoryName);
    
    await this.saveCategories();
    await this.savePrompts();
    
    // 如果当前筛选的是被删除的分类，重置为所有分类
    if (this.currentCategory === categoryName) {
      this.currentCategory = 'all';
    }
    
    this.updateCategoryFilter();
    this.updatePromptList();
    this.showToast('分类已删除，相关 Prompt 已归类到"其他"', 'success');
  }

  updateCategoryFilter() {
    const select = document.getElementById('qpm-category-filter');
    if (select) {
      const currentValue = select.value;
      select.innerHTML = `
        <option value="all">所有分类</option>
        ${this.categories.map(cat => `<option value="${cat}">${cat}</option>`).join('')}
      `;
      // 保持之前的选中状态
      if (this.categories.includes(currentValue)) {
        select.value = currentValue;
      }
    }
  }

  setupDragAndDrop(modal) {
    const categoriesList = modal.querySelector('#qpm-categories-list');
    let draggedElement = null;
    let draggedIndex = null;

    // 为所有分类项添加拖拽事件
    const categoryItems = modal.querySelectorAll('.qpm-category-item:not(.qpm-category-item-other)');
    
    categoryItems.forEach(item => {
      item.draggable = true;
      
      item.addEventListener('dragstart', (e) => {
        draggedElement = item;
        draggedIndex = parseInt(item.dataset.index);
        item.style.opacity = '0.5';
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/html', item.innerHTML);
      });

      item.addEventListener('dragend', (e) => {
        item.style.opacity = '';
        draggedElement = null;
        draggedIndex = null;
      });

      item.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        
        const afterElement = this.getDragAfterElement(categoriesList, e.clientY);
        if (afterElement == null) {
          categoriesList.appendChild(item);
        } else {
          categoriesList.insertBefore(item, afterElement);
        }
      });

      item.addEventListener('drop', async (e) => {
        e.preventDefault();
        await this.saveCategoryOrder(modal);
      });
    });
  }

  getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.qpm-category-item:not(.qpm-category-item-other):not(.dragging)')];
    
    return draggableElements.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      
      if (offset < 0 && offset > closest.offset) {
        return { offset: offset, element: child };
      } else {
        return closest;
      }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  async saveCategoryOrder(modal) {
    const categoryItems = modal.querySelectorAll('.qpm-category-item');
    const newOrder = [];
    
    categoryItems.forEach(item => {
      const categoryName = item.dataset.category;
      if (categoryName !== '其他') { // 排除"其他"分类，它会在最后添加
        newOrder.push(categoryName);
      }
    });
    
    // 确保"其他"分类在最后
    if (this.categories.includes('其他')) {
      newOrder.push('其他');
    }
    
    this.categories = newOrder;
    await this.saveCategories();
    this.updateCategoryFilter();
    
    // 更新当前分类选择
    if (this.currentCategory !== 'all' && !this.categories.includes(this.currentCategory)) {
      this.currentCategory = 'all';
    }
    
    this.showToast('分类顺序已更新', 'success');
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

}

// 初始化插件
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new QwenPromptManager();
  });
} else {
  new QwenPromptManager();
}