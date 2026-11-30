#ifndef IDATASETMANAGER_H_
#define IDATASETMANAGER_H_

#include <expected>
#include "threadTypes.h"

class IDatasetManager
{
public:
    virtual ~IDatasetManager() = default;

    [[nodiscard]] virtual std::expected<otOperationalDatasetTlvs, otError> getDataset(DatasetType) const = 0;
    [[nodiscard]] virtual std::expected<void, otError> setDataset(DatasetType, const otOperationalDatasetTlvs&) = 0;
};

#endif // IDATASETMANAGER_H_