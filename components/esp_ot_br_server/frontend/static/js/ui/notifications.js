import { registerActions } from '../util/dom.js';
import { openModal, closeModal } from './modal.js';

/*
Log-Fenster, Fehlermeldungen, Erfolgsmeldungen

frontend_log_show()
frontend_log_close()
titleFromUrl()
*/

export function initNotifications() {
  registerActions({ frontend_log_show, frontend_log_close });

  $(document).ajaxSuccess(function (event, xhr, settings) {
    const data = xhr.responseJSON;
    if (
      !data ||
      !Object.prototype.hasOwnProperty.call(data, 'error') ||
      !data.message
    )
      return;
    frontend_log_show(titleFromUrl(settings.url), {
      error: data.error,
      content: data.message,
    });
  });

  $(document).ajaxError(function (event, xhr, settings) {
    if (settings.error || xhr.status === 0) return;
    frontend_log_show(titleFromUrl(settings.url), {
      error: 1,
      content: 'Request failed (HTTP ' + xhr.status + ').',
    });
  });
}

export function frontend_log_show(title, arg) {
  document.getElementById('log_window_title').innerText = title;
  document.getElementById('log_window_title').style.fontSize = '25px';

  const content = document.getElementById('log_window_content');

  if (
    !Object.prototype.hasOwnProperty.call(arg, 'error') ||
    !Object.prototype.hasOwnProperty.call(arg, 'content')
  ) {
    content.innerText = 'Unknown: ';
    openModal('log_window');
    return;
  }

  content.style.color = arg.error === 0 ? 'green' : 'red';
  content.innerText = arg.content;

  openModal('log_window');
}

function frontend_log_close() {
  closeModal('log_window');
}

function titleFromUrl(url) {
  const segment =
    url.split('?')[0].split('/').filter(Boolean).pop() || 'Response';
  return segment.replace(/[_-]+/g, ' ').replace(/\b\w/g, function (c) {
    return c.toUpperCase();
  });
}
