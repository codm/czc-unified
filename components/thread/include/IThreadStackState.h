#ifndef ITHREADSTACKSTATE_H_
#define ITHREADSTACKSTATE_H_

// Interface segregation for ThreadNetwork
struct IThreadStackState {
    virtual ~IThreadStackState() = default;

    virtual bool isRunning() const = 0;
};

# endif // ITHREADSTACKSTATE_H_