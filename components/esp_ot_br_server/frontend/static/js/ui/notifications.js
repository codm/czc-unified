import { registerActions } from "../util/dom.js";

/*
Log-Fenster, Fehlermeldungen, Erfolgsmeldungen

frontend_log_show()
frontend_log_close()
titleFromUrl()
*/

export function initNotifications() {
  registerActions({ frontend_log_show, frontend_log_close });

  $(document).ajaxSuccess(function(event, xhr, settings) {
    const data = xhr.responseJSON;
    if (!data || !data.hasOwnProperty('error') || !data.message)
      return;
    frontend_log_show(titleFromUrl(settings.url), {error: data.error, content: data.message});
  });

  $(document).ajaxError(function(event, xhr, settings) {
    if (settings.error || xhr.status === 0)
      return;
    frontend_log_show(titleFromUrl(settings.url), {error: 1, content: 'Request failed (HTTP ' + xhr.status + ').'});
  });
}

export function frontend_log_show(title, arg) {

  document.getElementById("log_window_title").innerText = title;
  document.getElementById("log_window_title").style.fontSize = "25px";

  if (!arg.hasOwnProperty("error") || !arg.hasOwnProperty("content")) {
    document.getElementById("log_window").style.display = "flex";
    document.getElementById("log_window_content").innerText = "Unknown: ";
    return;
  }
  if (arg.error == 0)
    document.getElementById("log_window_content").style.color = "green";
  else
    document.getElementById("log_window_content").style.color = "red";

  document.getElementById("log_window").style.display = "flex";
  document.getElementById("log_window_content").innerText = arg.content;
  return;
}

function frontend_log_close() {
  document.getElementById("log_window").style.display = "none";
}

function titleFromUrl(url) {
  const segment = url.split('?')[0].split('/').filter(Boolean).pop() || 'Response';
  return segment.replace(/[_-]+/g, ' ').replace(/\b\w/g, function(c) { return c.toUpperCase(); });
}
