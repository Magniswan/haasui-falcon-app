# 第三方材料声明

`templates/jsapi/iot-miniapp-sdk/` 是随既有模板保存的第三方 SDK 材料，不属于本项目新授予 MIT 或 CC BY 4.0 的范围。原文件头、版权、许可和免责声明保持不变。

下表按当前文件中可见声明整理，不代表对所有 SDK 文件授权来源的完整审计：

| 材料或路径 | 当前可见声明 |
| --- | --- |
| `include/quickjs/quickjs.h` | Fabrice Bellard、Charlie Gordon 的版权及 MIT 许可，全文保留在文件头 |
| `include/jqutil_v2/jqbson.h`、`src/jqutil_v2/jqbson.cpp` | Dropbox, Inc. 的版权及 MIT 许可，全文保留在文件中 |
| `include/utils/` 内明确写有 Apache License, Version 2.0 的文件 | Android Open Source Project 等原权利人的声明；附 [Apache-2.0 全文](LICENSES/Apache-2.0.txt) |
| `include/utils/atomic-arm64.h`、`atomic-x86_64.h` | Android Open Source Project 的二条款再分发许可及免责声明，保留原文件头 |
| `include/utils/Functional.h` | Apple 的二条款再分发许可及免责声明，以及 Alibaba 版权声明，保留原文件头 |
| 其余带 Alibaba 版权或没有明确许可的 SDK 文件 | 当前材料没有提供足以逐项确认授权范围的统一许可；不能据此推定为 MIT、Apache-2.0 或 CC BY 4.0 |

使用或再分发第三方部分时，应依据对应文件和有权上游提供的许可；对授权尚未明确的文件，先取得适用授权或改用来源和许可明确的 SDK。根目录的新许可不补足这些材料缺失的许可，也不变更原权利人的权利。

后续补充第三方材料时，保留来源、版本、适用许可和必要声明；替换 SDK 时同步更新本清单。固件、厂商工具链和外部依赖并不因本项目授权而自动获得再分发许可。
