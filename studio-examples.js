import { createLoader } from './studio-loader.js?v=studio-loaders';

export const defaultExample = 'dialogos';
const exampleIds = new Set([defaultExample, 'login', 'documento', 'estados']);

export function normalizeExample(value) {
  return exampleIds.has(value) ? value : defaultExample;
}

export function createExamples({ panel, template, translate, navigate }) {
  const content = template.content.firstElementChild.cloneNode(true);
  const find = (selector) => content.querySelector(selector);
  const picker = find('#example-picker');
  const dialog = find('#example-dialog');
  const projectName = find('#example-project-name');
  const login = find('#example-login-form');
  const email = find('#example-email');
  const password = find('#example-password');
  const reveal = find('#example-reveal');
  const statePanel = find('.example-state');
  let example = defaultExample;
  let dialogKind = 'publish';
  let dialogStatus = '';
  let savedProjectName = '';
  let loginStatus = '';
  let demoState = 'empty';
  let stateTimer;
  let finishWhenLoaded = false;
  const loader = createLoader({
    root: statePanel,
    label: () => translate('examples.loading'),
    onComplete: () => {
      if (!finishWhenLoaded) return;
      clearTimeout(stateTimer);
      stateTimer = setTimeout(() => setDemoState('success'), 300);
    },
  });
  find('#example-state-status').after(loader.element);

  function updateDialog() {
    const editing = dialogKind === 'edit';
    const dialogTitle = translate(`examples.${dialogKind}`);
    dialog.dataset.labelWindow = dialogTitle;
    for (const title of content.querySelectorAll('#example-preview-title, #example-live-title')) {
      title.textContent = dialogTitle;
    }
    for (const description of content.querySelectorAll('.example-dialog-copy')) {
      description.textContent = translate(`examples.${dialogKind}Body`);
    }
    for (const label of content.querySelectorAll('.example-confirm-label')) {
      label.textContent = translate(`examples.${editing ? 'save' : dialogKind}`);
    }
    for (const button of content.querySelectorAll('[data-dialog-kind]')) {
      button.setAttribute('aria-pressed', String(button.dataset.dialogKind === dialogKind));
    }
    find('.example-preview-field').hidden = !editing;
    find('.example-live-field').hidden = !editing;
    projectName.required = editing;
    find('.example-preview-value').textContent = savedProjectName || translate('examples.project');
    find('#example-dialog-status').textContent = dialogStatus ? translate(dialogStatus) : '';
  }

  function updateLogin() {
    const status = find('#example-login-status');
    status.textContent = loginStatus ? translate(loginStatus) : '';
    for (const field of [email, password]) {
      const invalid = loginStatus === 'examples.loginError' && !field.validity.valid;
      field.setAttribute('aria-invalid', String(invalid));
      if (invalid) field.setAttribute('aria-describedby', status.id);
      else field.removeAttribute('aria-describedby');
    }
  }

  function updateState() {
    statePanel.dataset.state = demoState;
    for (const button of content.querySelectorAll('[data-example-state]')) {
      button.setAttribute('aria-pressed', String(button.dataset.exampleState === demoState));
    }
    find('#example-state-status').textContent = translate(`examples.${demoState}Body`);
    find('#example-recover').hidden = demoState !== 'error' && demoState !== 'empty';
    const showLoader = demoState === 'loading' && example === 'estados' && panel.contains(content);
    if (showLoader && loader.element.hidden) loader.start();
    else if (!showLoader) loader.stop();
    else loader.refresh();
  }

  function reloadDemo() {
    setDemoState('loading');
    finishWhenLoaded = true;
    // Without motion the bar holds still; finish after a short pause instead.
    stateTimer = setTimeout(() => setDemoState('success'), loader.element.dataset.ticking === 'true' ? 8000 : 650);
  }

  function setDemoState(next) {
    clearTimeout(stateTimer);
    finishWhenLoaded = false;
    demoState = next;
    updateState();
  }

  function localize() {
    for (const node of content.querySelectorAll('[data-i18n]')) {
      node.textContent = translate(node.dataset.i18n);
    }
    projectName.placeholder = translate('examples.project');
    updateDialog();
    updateLogin();
    updateState();
  }

  picker.addEventListener('change', () => navigate(picker.value));
  for (const button of content.querySelectorAll('[data-dialog-kind]')) {
    button.addEventListener('click', () => {
      dialogKind = button.dataset.dialogKind;
      dialogStatus = '';
      if (dialogKind === 'edit') projectName.value = savedProjectName;
      updateDialog();
      dialog.showModal();
      if (dialogKind === 'edit') projectName.focus();
      else find('#example-dialog-cancel').focus();
    });
  }
  find('#example-dialog-cancel').addEventListener('click', () => dialog.close());
  find('#example-dialog-form').addEventListener('submit', () => {
    if (dialogKind === 'edit') savedProjectName = projectName.value;
    dialogStatus = 'studio.demo';
    updateDialog();
  });
  reveal.addEventListener('change', () => { password.type = reveal.checked ? 'text' : 'password'; });
  login.addEventListener('submit', (event) => {
    event.preventDefault();
    const invalidField = [email, password].find((field) => !field.validity.valid);
    loginStatus = invalidField ? 'examples.loginError' : 'examples.loginSuccess';
    updateLogin();
    invalidField?.focus();
  });
  login.addEventListener('input', (event) => {
    if (event.target !== email && event.target !== password) return;
    loginStatus = '';
    updateLogin();
  });
  for (const button of content.querySelectorAll('[data-example-state]')) {
    button.addEventListener('click', () => setDemoState(button.dataset.exampleState));
  }
  find('#example-recover').addEventListener('click', () => {
    reloadDemo();
    find('#example-show-loading').focus();
  });
  find('#example-reset').addEventListener('click', () => {
    if (example === 'dialogos') {
      projectName.value = '';
      savedProjectName = '';
      dialogKind = 'publish';
      dialogStatus = '';
      updateDialog();
    } else if (example === 'login') {
      login.reset();
      password.type = 'password';
      loginStatus = '';
      updateLogin();
    } else if (example === 'estados') {
      setDemoState('empty');
    }
  });

  return {
    localize,
    show(value) {
      if (!value) {
        if (dialog.open) dialog.close();
        content.remove();
        loader.stop();
        return;
      }
      if (example !== value && dialog.open) dialog.close();
      example = value;
      if (!panel.contains(content)) {
        localize();
        panel.append(content);
      }
      picker.value = example;
      find('#example-reset').hidden = example === 'documento';
      for (const scene of content.querySelectorAll('[data-example]')) {
        scene.hidden = scene.dataset.example !== example;
      }
      updateState();
    },
    captureReadingPosition(stage) {
      if (!panel.contains(content) || example !== 'documento') return null;
      const top = stage.getBoundingClientRect().top;
      const sections = [...content.querySelectorAll('[data-reader-section]')];
      const section = sections.findLast((item) => item.getBoundingClientRect().top <= top);
      if (!section) return null;
      const offset = top - section.getBoundingClientRect().top;
      return () => {
        const rect = section.getBoundingClientRect();
        stage.scrollTop += rect.top - stage.getBoundingClientRect().top + Math.min(offset, rect.height - 1);
      };
    },
  };
}
