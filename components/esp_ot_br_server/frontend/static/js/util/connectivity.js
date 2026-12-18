import { apiRequest } from '../core/api.js';

export function waitForEspRestart() {
  return new Promise(function (resolve) {
    let hasObservedOffline = false;

    function _pollDevice() {
      apiRequest({
        url: location.href,
        method: 'GET',
        dataType: 'html',
        cache: false,
        timeout: 2000,
        global: false,
        logFailure: false,
      })
        .done(function () {
          if (hasObservedOffline) {
            resolve();
            return;
          }
          setTimeout(_pollDevice, 500);
        })
        .fail(function () {
          hasObservedOffline = true;
          setTimeout(_pollDevice, 1000);
        });
    }

    _pollDevice();
  });
}