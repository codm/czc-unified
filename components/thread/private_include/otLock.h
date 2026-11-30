#ifndef OTLOCK_H_
#define OTLOCK_H_

#include "esp_openthread_lock.h"

// RAII wrapper for the otLock
class otLock
{
public:
    otLock() { esp_openthread_lock_acquire(portMAX_DELAY); }
    ~otLock() { esp_openthread_lock_release(); }

    otLock(const otLock&) = delete;
    otLock& operator=(const otLock&) = delete;
    otLock(otLock&&) = delete;
    otLock& operator=(otLock&&) = delete;
};

#endif // OTLOCK_H_