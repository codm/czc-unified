#ifndef OTLOCK_H_
#define OTLOCK_H_

#include "esp_openthread_lock.h"

// RAII wrapper for the otLock
class OtLock
{
public:
    OtLock() { esp_openthread_lock_acquire(portMAX_DELAY); }
    ~OtLock() { esp_openthread_lock_release(); }

    OtLock(const OtLock&) = delete;
    OtLock& operator=(const OtLock&) = delete;
    OtLock(OtLock&&) = delete;
    OtLock& operator=(OtLock&&) = delete;
};

#endif // OTLOCK_H_