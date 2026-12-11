export function createWatchdog(timeout, onTimeout) {
    let timer = null;

    function reset() {
        clearTimeout(timer);

        timer = setTimeout(() => {
            onTimeout();
        }, timeout);
    }

    function stop() {
        clearTimeout(timer);
        timer = null;
    }

    function start() {
        reset();
    }

    return {
        start,
        reset,
        stop
    };
}