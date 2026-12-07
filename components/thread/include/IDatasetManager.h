#ifndef IDATASETMANAGER_H_
#define IDATASETMANAGER_H_

#include <expected>
#include "threadTypes.h"

class IDatasetManager
{
public:
    virtual ~IDatasetManager() = default;

    [[nodiscard]] virtual std::expected<otOperationalDatasetTlvs, otError> getDataset(DatasetType) const = 0;
    [[nodiscard]] virtual std::expected<DatasetWriteResult, otError> setDataset(DatasetType type, const otOperationalDataset& changes) = 0;
};

#endif // IDATASETMANAGER_H_