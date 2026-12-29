# 导演台引擎层快照（2026-12-30 07:40:33）

> 本地层真源：`DSH插件设计/engine-layer/`。云端只放协议、登记表与冒烟产出，不放引擎本体。
> 同步方向单向发布：本地冒烟通过 → 快照同步进网页仓 `engine/` → 本地提交 → 等待 Muse 核验后推送。

## 版本对齐
| 维度 | 值 |
|---|---|
| 引擎层版本 (`engine_layer_version`) | `0.2.0` |
| 数据协议版本 (`schema_version`) | `director-scene/0.1` |
| Bob 登记钉死版本 (`pinned_version`) | `1.3.3` |
| Bob 实测运行版本 | `bob-macos-arm64 1.3.3` |
| 同步时刻 | `2026-12-30 07:40:33` |

## 冒烟实测摘要
- 帧范围：`1..24` @ `24.0` fps（共 `24` 帧）
- 水密性：`all_watertight=True`（non_watertight=[]）
- 骨骼蒙皮：`skins=1`，`joints_per_skin=[48]`，`has_skeleton_animation=True`
- 动画与机位：`animations=1`，`animation_channels=42`，`has_camera_animation=True`
- 预览图：`2x2_contact_sheet` `[1280, 720]`，`motion_delta_mean=16.263`

## 快照文件清单（SHA256）
| 文件 | 字节 | SHA256 |
|---|---:|---|
| `director-scene-schema.json` | 1939 | `5d4dad9a25cef8732cdc4bb12b3745797513f67e5f87ef1eb8ea0cb7a0ba1329` |
| `engine-registry.yaml` | 3743 | `e684e321ffbefc39996ffe43876daae1b3de5092d30ac9aa43c5cd914efc4b70` |
| `smoke-scene.glb` | 256624 | `21ee1b2e39e02dbb7b8419996c67659951a11e3c35ee8532f6fdf299f4c51f94` |
| `smoke-preview.png` | 195277 | `c059f5ec6fd52d467bacecfcfb5984d995225242bf89c193dbd24b3289254fed` |
| `smoke-report.json` | 3112 | `c3bd0c8cb053001f6027a53f008787e84c3f63274818ee5fbc6be602b134e02e` |
