---
kind: upgrade-guide
description: CPD Desktop 使用独立的本地状态，不提供应用内更新或模型提供方。
---

# CPD Desktop 本地工作区

[English](guide.md) | 中文

## 变更

CPD Desktop 直接打开工作区，不提供应用内更新、账号登录或模型提供方配置。`userData/cpd-local` 下的新目录不导入旧的 Harness 或浏览器状态；旧文件保留在磁盘上。

## 迁移

1. 保留原有设置、凭据和浏览器文件，不要将它们复制到 `userData/cpd-local`。
2. 管理员批准该构建后，打开 CPD，确认“**关于 CPD**”显示版本，并确认应用菜单和“**设置 → 通用**”没有更新操作。
3. 只在管理员授权下通过 GitHub 管理发行版。在公司设备上使用前，遵循 [CPD 运行时验证策略](../../../../FORK_POLICY.md#desktop-privacy-and-release-qualification)。
