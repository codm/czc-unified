/*
DOM-Elemente sicher abrufen, allgemeine DOM-Hilfen
*/

const actionHandlers = new Map();
const boundEvents = new Set();

export function registerActions(handlers) {
  for (const [name, handler] of Object.entries(handlers)) {
    actionHandlers.set(name, handler);
  }

  for (const type of ['click', 'change']) {
    if (boundEvents.has(type))
      continue;

    document.addEventListener(type, _dispatchAction);
    boundEvents.add(type);
  }
}

export function serializeFormToJson(form) {
  const result = {};

  for (const [name, value] of new FormData(form).entries()) {
    if (Object.prototype.hasOwnProperty.call(result, name)) {
      if (Array.isArray(result[name]))
        result[name].push(value);
      else
        result[name] = [result[name], value];
    } else {
      result[name] = value;
    }
  }

  return result;
}

export function setText(el, value) {
  if (!el) {
    return false;
  }
  el.textContent = value === null || value === undefined ? "" : String(value);
  return true;
}

function _dispatchAction(event) {
  const element = event.target.closest('[data-action]');
  if (!element || (element.dataset.actionEvent || 'click') !== event.type)
    return;

  const handler = actionHandlers.get(element.dataset.action);
  if (!handler)
    return;

  const args = element.dataset.actionArgs
    ? JSON.parse(element.dataset.actionArgs)
    : [];
  if (!Array.isArray(args))
    throw new TypeError('data-action-args must be a JSON array');

  handler(...args.map(function(arg) {
    if (arg === '$element')
      return element;
    if (arg === '$value')
      return element.value;
    return arg;
  }));
}


