(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const toastStack = $('#toastStack');
  const toastTimers = new WeakMap();
  function animateStackShift(previousTops) {
    previousTops.forEach(({el, top}) => {
      if (!el.isConnected) return;
      const newTop = el.getBoundingClientRect().top;
      const delta = top - newTop;
      if (!delta) return;
      el.style.transition = 'none';
      el.style.setProperty('--toast-y', `${delta}px`);
      el.getBoundingClientRect();
      requestAnimationFrame(() => {
        if (!el.isConnected) return;
        el.style.transition = '';
        el.style.setProperty('--toast-y', '0px');
      });
    });
  }
  function dismissToast(el) {
    if (!el || el.classList.contains('sqd-leaving')) return;
    clearTimeout(toastTimers.get(el));
    const finish = () => {
      if (!el.isConnected) return;
      const remaining = $$('.sqd-toast', toastStack).filter(item => item !== el).map(item => ({el:item, top:item.getBoundingClientRect().top}));
      el.remove();
      animateStackShift(remaining);
    };
    // Use a dedicated keyframe animation so FLIP stack transitions cannot suppress the exit motion.
    el.addEventListener('animationend', e => {
      if (e.target === el && e.animationName === 'toastSlideOut') finish();
    });
    el.classList.add('sqd-leaving');
    // Fallback for reduced-motion settings or browsers that skip animationend.
    setTimeout(finish, 320);
  }
  function toast(message, kind='info') {
    const previous = $$('.sqd-toast:not(.sqd-leaving)', toastStack).map(el => ({el, top:el.getBoundingClientRect().top}));
    const el = document.createElement('div');
    el.className = 'sqd-toast' + (kind === 'warning' ? ' sqd-toast-warning' : kind === 'error' ? ' sqd-toast-error' : '');
    el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    const text = document.createElement('div');
    text.className = 'sqd-toast-message';
    text.textContent = String(message);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'sqd-toast-close';
    close.setAttribute('aria-label', '关闭通知');
    close.innerHTML = '&times;';
    close.addEventListener('click', () => dismissToast(el));
    el.append(text, close);
    el.style.setProperty('--toast-x', '0px');
    el.style.setProperty('--toast-y', '0px');
    toastStack.insertBefore(el, toastStack.firstChild);
    animateStackShift(previous);
    // Intentional: new notifications appear immediately with no entrance animation.
    toastTimers.set(el, setTimeout(() => dismissToast(el), 3600));
    return el;
  }
  document.addEventListener('click', e => {
    const button = e.target.closest('[data-toast]');
    if (button) toast(button.dataset.toast);
  });

  // Theme and accent
  $('#themeToggle').addEventListener('click', () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    $('#themeToggle').textContent = root.dataset.theme === 'dark' ? '☾' : '☼';
    toast(root.dataset.theme === 'dark' ? '已切换深色主题' : '已切换浅色主题');
  });
  const accents = ['#0078d7','#008a00','#e51400','#603cba','#f0a30a','#00aba9'];
  let accentIndex = 0;
  function setAccent(color) {
    document.documentElement.style.setProperty('--accent', color);
    const darker = color === '#f0a30a' ? '#c88700' : color === '#00aba9' ? '#008e8c' : color === '#008a00' ? '#006f00' : color === '#e51400' ? '#c10f00' : color === '#603cba' ? '#4d2e9c' : '#006cc1';
    document.documentElement.style.setProperty('--accent-hover', darker);
    const soft = color === '#f0a30a' ? '#fff0cc' : color === '#00aba9' ? '#d5f2f1' : color === '#008a00' ? '#dff1df' : color === '#e51400' ? '#f9dfdc' : color === '#603cba' ? '#e9e1fa' : '#dceefb';
    document.documentElement.style.setProperty('--accent-soft', soft);
    $('#tokenAccent').textContent = color;
    $$$('.sqd-color-swatch').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.color === color)));
  }
  $('#accentToggle').addEventListener('click', () => {
    accentIndex = (accentIndex + 1) % accents.length;
    setAccent(accents[accentIndex]);
    toast('强调色已切换');
  });
  $$$('.sqd-color-swatch').forEach(b => b.addEventListener('click', () => setAccent(b.dataset.color)));

  // Toggle buttons
  const toggleNames = {boldBtn:'粗体', italicBtn:'斜体', pinBtn:'固定'};
  Object.keys(toggleNames).forEach(id => {
    const b = $('#'+id);
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('sqd-toggled', on);
      $('#toggleStatus').textContent = toggleNames[id] + (on ? '：已启用' : '：已关闭');
    });
  });
  function bindMenu(triggerId, menuId) {
    const trigger = $('#'+triggerId), menu = $('#'+menuId);
    trigger.addEventListener('click', () => {
      menu.hidden = !menu.hidden;
      trigger.setAttribute('aria-expanded', String(!menu.hidden));
    });
    document.addEventListener('click', e => {
      if (!menu.contains(e.target) && !trigger.contains(e.target)) menu.hidden = true;
    });
  }
  bindMenu('splitMenuBtn','splitMenu');
  bindMenu('menuToggle','contextMenu');

  // Password visibility toggle: preserve the current value and update accessible state.
  const passwordField = $('#passwordField');
  const revealPassword = $('#revealPassword');
  revealPassword.setAttribute('aria-pressed', 'false');
  revealPassword.addEventListener('click', () => {
    const reveal = passwordField.type === 'password';
    passwordField.type = reveal ? 'text' : 'password';
    revealPassword.textContent = reveal ? '隐藏' : '显示';
    revealPassword.setAttribute('aria-pressed', String(reveal));
  });

  // Search
  $('#searchForm').addEventListener('submit', e => {
    e.preventDefault();
    const q = $('#searchInput').value.trim();
    if (!q) { $('#searchResult').textContent = '请输入要搜索的内容。'; return; }
    const matches = $$('main .sqd-demo').filter(d => d.innerText.toLowerCase().includes(q.toLowerCase()));
    $('#searchResult').textContent = `搜索“${q}”：在 ${matches.length} 个控件示例中找到匹配内容。`;
    if (matches[0]) matches[0].scrollIntoView({behavior:'smooth',block:'center'});
  });

  // Radio theme demo
  $$$('input[name="themeMode"]').forEach(r => r.addEventListener('change', () => {
    $('#radioStatus').textContent = '当前选择：' + ({light:'浅色主题',dark:'深色主题',system:'跟随系统（演示）'}[r.value]);
    if (r.value === 'light' || r.value === 'dark') {
      document.documentElement.dataset.theme = r.value;
      $('#themeToggle').textContent = r.value === 'dark' ? '☾' : '☼';
    }
  }));
  // Switches
  function updateSwitches() {
    $('#toggleOutput').textContent = 'Wi-Fi ' + ($('#wifiToggle').checked ? '已开启' : '已关闭') + '；蓝牙 ' + ($('#bluetoothToggle').checked ? '已开启' : '已关闭') + '。';
  }
  $('#wifiToggle').addEventListener('change', updateSwitches);
  $('#bluetoothToggle').addEventListener('change', updateSwitches);

  // Choice chips: selection persists after release; active/pressed appearance temporarily overrides it.
  $$('.sqd-chip').forEach(chip => chip.addEventListener('click', () => {
    $$('.sqd-chip').forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
    toast('筛选条件：' + chip.textContent.trim());
  }));
  // Tags: click the label to toggle selection; the separate × button removes the tag.
  $('#tags').addEventListener('click', e => {
    const remove = e.target.closest('.sqd-tag-remove');
    if (remove) {
      const tag = remove.closest('.sqd-tag');
      const name = tag.querySelector('.sqd-tag-label')?.textContent.trim() || '标签';
      tag.remove();
      toast(name + ' 已移除');
      return;
    }
    const label = e.target.closest('.sqd-tag-label');
    if (label) {
      const selected = label.getAttribute('aria-pressed') !== 'true';
      label.setAttribute('aria-pressed', String(selected));
      toast(label.textContent.trim() + (selected ? ' 已选择' : ' 已取消选择'));
    }
  });

  // Sliders and progress
  [['volume','volumeValue',''],['brightness','brightnessValue','%']].forEach(([id,out,suffix]) => {
    const updateRange = e => { const pct = ((Number(e.target.value)-Number(e.target.min||0))/(Number(e.target.max||100)-Number(e.target.min||0)))*100; e.target.style.setProperty('--range-fill', pct+'%'); $('#'+out).textContent = e.target.value + suffix; }; $('#'+id).style.setProperty('--range-fill', ($('#'+id).value/($('#'+id).max||100)*100)+'%'); $('#'+id).addEventListener('input', updateRange);
  });
  let progress = 62;
  $('#progressNext').addEventListener('click', () => {
    progress = progress >= 100 ? 0 : Math.min(100, progress + 13);
    $('#progress').firstElementChild.style.setProperty('--progress', progress+'%');
    $('#progressValue').textContent = progress+'%';
  });
  // Rating
  let rating = 0;
  function drawRating() {
    $$$('#rating button').forEach(b => {
      const on = Number(b.dataset.value) <= rating;
      b.classList.toggle('sqd-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $('#ratingValue').textContent = rating ? `${rating} / 5` : '未评分';
  }
  $$$('#rating button').forEach(b => b.addEventListener('click', () => { rating = Number(b.dataset.value); drawRating(); }));
  // Stepper
  let step = 3;
  function drawStep() { $('#stepValue').textContent = step; $('#stepDown').disabled = step <= 0; $('#stepUp').disabled = step >= 99; }
  $('#stepDown').addEventListener('click', () => { step = Math.max(0,step-1); drawStep(); });
  $('#stepUp').addEventListener('click', () => { step = Math.min(99,step+1); drawStep(); });

  // Directional Tabs / Pivot: old view exits one way while new view enters from the opposite side.
  const slideSwapTimers = new WeakMap();
  function slideSwap(panel, text, direction) {
    const previous = slideSwapTimers.get(panel);
    // If another selection arrives mid-animation, settle the in-flight target first.
    // This prevents stale layers from stacking or inheriting an intermediate transform.
    if (previous) {
      window.clearTimeout(previous.timer);
      panel.replaceChildren(document.createTextNode(previous.targetText));
      panel.dataset.currentText = previous.targetText;
      panel.style.minHeight = '';
      slideSwapTimers.delete(panel);
    }
    const currentText = panel.dataset.currentText || panel.textContent;
    if (currentText === text) return;

    const startingHeight = panel.getBoundingClientRect().height;
    const old = document.createElement('div');
    old.textContent = currentText;
    old.className = direction === 'left' ? 'sqd-slide-old-left' : 'sqd-slide-old-right';
    // The parent has 16px top padding. Match it so the outgoing text does not jump upward.
    Object.assign(old.style, { position: 'absolute', top: '16px', left: '0', right: '0', width: '100%' });

    const incoming = document.createElement('div');
    incoming.textContent = text;
    // The incoming view starts at the opposite edge; both views travel in the same horizontal direction.
    incoming.className = direction === 'left' ? 'sqd-slide-new-right' : 'sqd-slide-new-left';
    Object.assign(incoming.style, { position: 'relative', width: '100%' });

    panel.dataset.currentText = text;
    panel.replaceChildren(old, incoming);
    // Hold the viewport at the larger height through the movement to avoid vertical layout jumps.
    panel.style.minHeight = Math.max(startingHeight, panel.scrollHeight, 52) + 'px';

    const state = { timer: null, targetText: text };
    state.timer = window.setTimeout(() => {
      panel.replaceChildren(document.createTextNode(text));
      panel.style.minHeight = '';
      slideSwapTimers.delete(panel);
    }, 240);
    slideSwapTimers.set(panel, state);
  }
  const tabCopy = {
    overview:'这是概览面板。标签切换会更新当前内容。',
    details:'详细信息面板：使用明确的层级呈现补充内容，不需要额外装饰。',
    settings:'设置面板：用户可以在这里调整偏好，并立即看到控件状态变化。'
  };
  let activeTabIndex = 0;
  const tabKeys = ['overview','details','settings'];
  $$$('[data-tab]').forEach((tab, index) => tab.addEventListener('click', () => {
    if (index === activeTabIndex) return;
    const direction = index > activeTabIndex ? 'left' : 'right';
    activeTabIndex = index;
    $$$('[data-tab]').forEach(t => t.setAttribute('aria-selected', String(t === tab)));
    slideSwap($('#tabPanel'), tabCopy[tab.dataset.tab], direction);
  }));
  const pivotCopy = {
    messages:'你有 3 条未读消息。选择其他章节查看不同内容。',
    recent:'最近活动：你刚刚查看了控件目录。',
    favorites:'收藏内容：这里显示已保存的项目。',
    missed:'未接项目：目前没有未接记录。'
  };
  const pivotKeys = ['messages','recent','favorites','missed'];
  let activePivotIndex = 0;
  $$$('[data-pivot]').forEach((tab, index) => tab.addEventListener('click', () => {
    if (index === activePivotIndex) return;
    const direction = index > activePivotIndex ? 'left' : 'right';
    activePivotIndex = index;
    $$$('[data-pivot]').forEach(t => t.setAttribute('aria-selected', String(t === tab)));
    slideSwap($('#pivotBody'), pivotCopy[tab.dataset.pivot], direction);
  }));
  // Accordion
  $$$('.sqd-accordion-trigger').forEach(trigger => trigger.addEventListener('click', () => {
    const panel = trigger.nextElementSibling;
    const open = trigger.getAttribute('aria-expanded') === 'true';
    trigger.setAttribute('aria-expanded', String(!open));
    panel.hidden = open;
    trigger.lastElementChild.textContent = open ? '＋' : '−';
  }));
  function initComboBox(combo) {
    const trigger = $('.sqd-combobox-trigger', combo);
    const popup = $('.sqd-combobox-popup', combo);
    const valueLabel = $('.sqd-combobox-value', combo);
    const hiddenId = combo.id === 'selectCombo' ? 'selectField' : (combo.id === 'overlayCombo' ? 'overlayComboValueField' : combo.dataset.valueTarget);
    const hiddenValue = hiddenId ? $('#'+hiddenId) : null;
    const options = $$('.sqd-combobox-option', popup);
    if (!trigger || !popup || !valueLabel || !options.length) return;
    let selectedIndex = Math.max(0, options.findIndex(option => option.getAttribute('aria-selected') === 'true'));
    let activeIndex = selectedIndex;
    let closeTimer = null;

    function sizeToLongestItem() {
      // Respect an explicit inline width or data-width supplied by the page author.
      if (combo.dataset.width) {
        combo.style.width = combo.dataset.width;
        combo.dataset.autoSized = 'false';
        return;
      }
      if (combo.style.width && combo.dataset.autoSized !== 'true') return;
      const cs = getComputedStyle(trigger);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.font = cs.font;
      const longest = Math.max(...options.map(option => ctx.measureText(option.textContent.trim()).width));
      // Text + left/right padding + arrow area + borders; 128px keeps the compact reference default.
      const width = Math.max(128, Math.ceil(longest + 9*2 + 22 + 4));
      combo.style.width = `${width}px`;
      combo.dataset.autoSized = 'true';
    }

    function setActive(index, focusOption = true) {
      activeIndex = (index + options.length) % options.length;
      options.forEach((option, i) => {
        option.classList.toggle('sqd-is-active', i === activeIndex);
        option.tabIndex = -1;
      });
      const active = options[activeIndex];
      trigger.setAttribute('aria-activedescendant', active.id || '');
      active.scrollIntoView({block:'nearest'});
      if (focusOption) active.focus({preventScroll:true});
    }

    function open(preferIndex = selectedIndex) {
      clearTimeout(closeTimer);
      sizeToLongestItem();
      popup.classList.remove('sqd-is-closing');
      combo.classList.add('sqd-open');
      combo.closest('.sqd-demo')?.classList.add('sqd-combo-host-open');
      popup.hidden = false;
      popup.style.animation = 'none';
      void popup.offsetWidth;
      popup.style.animation = '';
      trigger.setAttribute('aria-expanded', 'true');
      setActive(preferIndex, true);
    }

    function close(restoreFocus = false) {
      if (popup.hidden) return;
      combo.classList.remove('sqd-open');
      combo.closest('.sqd-demo')?.classList.remove('sqd-combo-host-open');
      popup.classList.add('sqd-is-closing');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.removeAttribute('aria-activedescendant');
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        popup.hidden = true;
        popup.classList.remove('sqd-is-closing');
      }, 160);
      if (restoreFocus) trigger.focus({preventScroll:true});
    }

    function choose(index) {
      selectedIndex = index;
      const option = options[index];
      valueLabel.textContent = option.textContent.trim();
      if (hiddenValue) hiddenValue.value = option.dataset.value || option.textContent.trim();
      options.forEach((item, i) => item.setAttribute('aria-selected', String(i === index)));
      close(true);
    }

    sizeToLongestItem();
    trigger.addEventListener('click', () => popup.hidden ? open() : close(true));
    trigger.addEventListener('keydown', e => {
      if (['ArrowDown','ArrowUp','Enter',' '].includes(e.key)) {
        e.preventDefault();
        if (popup.hidden) open(e.key === 'ArrowUp' ? selectedIndex - 1 : selectedIndex);
        else setActive(activeIndex + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0), true);
      } else if (e.key === 'Home') { e.preventDefault(); open(0); }
      else if (e.key === 'End') { e.preventDefault(); open(options.length - 1); }
      else if (e.key === 'Escape' && !popup.hidden) { e.preventDefault(); close(true); }
    });
    options.forEach((option, index) => {
      if (!option.id) option.id = `${combo.id || 'combo'}Option${index}`;
      option.addEventListener('click', () => choose(index));
      option.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault(); setActive(index + (e.key === 'ArrowDown' ? 1 : -1), true);
        } else if (e.key === 'Home') { e.preventDefault(); setActive(0, true); }
        else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1, true); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(index); }
        else if (e.key === 'Escape') { e.preventDefault(); close(true); }
        else if (e.key === 'Tab') close(false);
      });
      option.addEventListener('pointermove', () => { activeIndex = index; });
    });
    document.addEventListener('pointerdown', e => {
      if (!combo.contains(e.target) && !popup.hidden) close(false);
    });
    window.addEventListener('resize', () => {
      if (combo.dataset.autoSized === 'true') {
        combo.style.width = '';
        combo.dataset.autoSized = 'false';
        sizeToLongestItem();
      }
    });
  }
  $$$('.sqd-combobox').forEach(initComboBox);

  // Selectable list
  $$$('#listView li').forEach(item => {
    const select = () => {
      $$$('#listView li').forEach(li => { li.style.background=''; li.setAttribute('aria-pressed','false'); });
      item.style.background = 'var(--accent-soft)';
      item.setAttribute('aria-pressed','true');
      $('#listStatus').textContent = '已选择：' + item.innerText.replace(/\s+/g,' ').trim();
    };
    item.addEventListener('click', select);
    item.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(); } });
  });

  // Toast examples
  $('#showToast').addEventListener('click', () => toast('这是一条普通通知。'));
  $('#showSuccess').addEventListener('click', () => toast('这是一条普通主题色通知。','success'));
  $('#showWarning').addEventListener('click', () => toast('请注意：这是一条警告通知。','warning'));
  $('#showError').addEventListener('click', () => toast('操作失败，请重试。','error'));

  // Form validation
  $('#validationForm').addEventListener('submit', e => {
    e.preventDefault();
    const input = $('#validateEmail');
    if (input.checkValidity()) {
      input.classList.remove('sqd-error');
      $('#emailHelp').textContent = '邮箱格式正确。';
      $('#emailHelp').style.color = 'var(--success)';
      $('#validationResult').textContent = '验证通过 ✓';
      toast('邮箱验证通过','success');
    } else {
      input.classList.add('sqd-error');
      $('#emailHelp').textContent = '请输入有效的邮箱地址。';
      $('#emailHelp').style.color = 'var(--danger)';
      $('#validationResult').textContent = '请检查输入';
      input.reportValidity();
    }
  });

  // Centered and bottom ContentDialogs, each with independent focus restoration.
  function setupDialog(backdropId, openId, cancelId, confirmId, successMessage) {
    const backdrop = $('#'+backdropId);
    let previousFocus = null;
    const open = () => { previousFocus = document.activeElement; backdrop.classList.add('sqd-open'); $('#'+cancelId).focus(); };
    const close = () => { backdrop.classList.remove('sqd-open'); if (previousFocus) previousFocus.focus(); };
    $('#'+openId).addEventListener('click', open);
    $('#'+cancelId).addEventListener('click', close);
    $('#'+confirmId).addEventListener('click', () => { close(); toast(successMessage,'success'); });
    backdrop.addEventListener('click', e => { if(e.target === backdrop) close(); });
    return {backdrop, close};
  }
  const centerDialog = setupDialog('dialogBackdrop','openDialog','cancelDialog','confirmDialog','已确认演示操作');
  const bottomDialog = setupDialog('bottomDialogBackdrop','openBottomDialog','cancelBottomDialog','confirmBottomDialog','已确认底部对话框操作');
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape') {
      if(centerDialog.backdrop.classList.contains('sqd-open')) centerDialog.close();
      if(bottomDialog.backdrop.classList.contains('sqd-open')) bottomDialog.close();
    }
  });

  // File input
  $('#fileInput').addEventListener('change', e => {
    const file = e.target.files[0];
    $('#fileName').textContent = file ? `${file.name} · ${(file.size/1024).toFixed(1)} KB` : '尚未选择文件。';
  });

  // Active navigation tracking
  const navLinks = $$('#nav a');
  const sections = navLinks.map(a => $(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) navLinks.forEach(a => a.classList.toggle('sqd-active', a.hash === '#'+entry.target.id));
      });
    }, {rootMargin:'-18% 0px -70% 0px'});
    sections.forEach(s => observer.observe(s));
  }
})();
