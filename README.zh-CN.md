# Commit Coast

**把 GitHub 贡献图画成一条海边铁路。在日历上圈出代表作合并的日子，附上链接，让访客看看你做了什么。**

[![夕阳下，列车驶过海湾。铁轨下方的灯格记录了一整年的贡献。点击打开生成器。](examples/sunset.svg)](https://zichen0116.github.io/commit-coast/?lang=zh)

**[生成我的海岸线](https://zichen0116.github.io/commit-coast/?lang=zh)** · [看看 @octocat 的午夜列车](https://zichen0116.github.io/commit-coast/?user=octocat&theme=midnight&lang=zh) · [复制工作流](examples/coast.yml) · [English](README.md)

示例使用虚构数据。铁轨下方每列代表一周，时间从左向右推移。每列从上到下是周日到周六，灯格越亮，当天贡献越多。每周的贡献总数还决定了远处海岸的起伏和沿岸房屋的高度。

| 月夜 | 樱花 |
| :---: | :---: |
| [![月光下的蓝色海湾与列车](examples/midnight.svg)](https://zichen0116.github.io/commit-coast/?theme=midnight&lang=zh) | [![粉色云霞下的海边列车](examples/sakura.svg)](https://zichen0116.github.io/commit-coast/?theme=sakura&lang=zh) |

[对比三个主题，下载 GIF、中文短视频和高清截图 →](https://zichen0116.github.io/commit-coast/gallery/?lang=zh)

## 放进 GitHub 个人主页

[打开生成器](https://zichen0116.github.io/commit-coast/?lang=zh)，输入 GitHub 用户名，选择落日、月夜或樱花主题。指向灯格就能查看当天的贡献数。无需登录即可下载。

| 格式 | 适用场景 | 动画效果 |
| --- | --- | --- |
| SVG | GitHub 个人主页 | 独立文件，支持系统的减少动态效果设置和页面上的动画开关。 |
| GIF | 聊天、社区发帖 | 1024 × 416，列车每 18 秒循环一次。背景静止，关闭预览动画后仍可导出动图。 |
| PNG | 分享截图、制作幻灯片 | 2048 × 832 静图。 |

只想保存这一次的画面，可以把下载的 SVG 命名为 `coast.svg`，放在 `README.md` 旁边，再贴入下方的 Markdown。想每天更新，就让 GitHub Actions 帮你生成图片。

1. 用自己的用户名生成图片，点击 **添加到 README → 打开 GitHub** 进入工作流编辑页。也可以直接[复制默认 YAML](examples/coast.yml)。
2. 打开你的[个人主页公开仓库](https://docs.github.com/zh/account-and-profile/how-tos/profile-customization/managing-your-profile-readme)（`你的用户名/你的用户名`），将工作流保存到默认分支的 `.github/workflows/coast.yml`。
3. 等 **Actions → Commit Coast** 生成 `coast.svg` 后，把下面这行贴进 `README.md`。

```md
[![我的 GitHub 贡献列车](./coast.svg)](https://github.com/zichen0116/commit-coast)
```

提交上述工作流文件会触发生成。之后每天 UTC 03:23（北京时间 11:23）定时运行，也可以手动触发。工作流需要 `contents: write` 权限，只有在 `coast.svg` 变化时才会提交。如果分支保护阻止推送，可以手动上传下载的图片。

<details>
<summary>自定义 Action 参数</summary>

Action 默认读取仓库所有者的贡献日历，将 SVG 写入运行环境。[完整工作流](examples/coast.yml)还包含检出仓库与提交图片的步骤。

```yaml
- uses: zichen0116/commit-coast@v1
  with:
    username: octocat
    theme: midnight
    motion: 'false'
    output: coast.svg
```

在你的个人主页仓库里省略 `username` 就能使用自己的数据。主题、动画和路径的默认值分别为 `sunset`、`'true'` 和 `coast.svg`。如果修改输出路径，记得同步修改提交步骤和 Markdown。

</details>

## 展示代表作

**挑选代表作** 支持最多三条你提交且已合并的公开 PR。日历按合并日期（UTC）标记，同一天共用一个圆圈。

点 **复制作品链接**，把带日期的 Markdown 列表粘贴到 README 的图片下方。自动更新的日历不含代表作标记，README 里的作品链接会保留。**复制链接** 可分享在线预览。预览的日期范围随时间推移，超出范围或无法访问的 PR 可能不再显示。

## 画出本地仓库的提交历史

在目标 Git 仓库中运行以下命令，然后在生成器中点击 **导入本地 Git 记录 → 选择文件**，打开 `days.txt`。

```sh
git log --format=%ad --date=short > days.txt
```

文件里每行是一次提交的作者日期。画面展示截至文件中最新日期的 365 天，统计当前分支历史中的所有作者。只想看个人记录，可以在 `>` 前加上 `--author="you@example.com"`。提交次数和 [GitHub 主页的贡献数](https://docs.github.com/zh/account-and-profile/reference/profile-contributions-reference)采用不同的统计规则。

也可以导入 JSON。日期不能重复，次数必须是非负整数。亮度 `level` 可以填 0 到 4，省略时自动计算。

```json
[
  {"date": "2025-04-01", "count": 2},
  {"date": "2025-04-02", "count": 8}
]
```

浏览器在本地读取文件，大小上限为 5 MiB。请下载图片保存导入结果。每日工作流的数据来源始终是 GitHub 贡献日历。

## 使用命令行

需要 Node.js 22 或更高版本，无需安装依赖。

```sh
git clone https://github.com/zichen0116/commit-coast.git
cd commit-coast
node cli.mjs --demo
node cli.mjs --user octocat --theme midnight --output assets/coast.svg
node cli.mjs --input days.json --theme sakura --still --output local.svg
```

`--demo` 和 `--input` 支持离线使用。将上面的 JSON 保存为 `days.json` 即可试用最后一条命令。命令行支持导入 JSON，浏览器还可以导入 Git 日期文本。想保留旧图时，请指定新的输出路径。

## 数据与隐私

- 网页和未配置令牌的命令行会把查询的用户名发给第三方 [GitHub Contributions API](https://github.com/grubersjoe/github-contributions-api)（`github-contributions-api.jogruber.de`）。
- **挑选代表作** 通过 GitHub 公开接口查询，无需令牌。页面从最近更新的 100 条匹配记录中展示最多 50 条。访问受限时可能暂时没有结果。
- 在线预览链接包含用户名、显示设置、选中的仓库名和 PR 编号。打开链接时会重新向 GitHub 核对这些公开 PR。下载的图片只标记日期，不嵌入 PR 标题或链接。
- Action 通过内置的 `github.token` 请求 GitHub GraphQL。命令行检测到 `GH_TOKEN` 或 `GITHUB_TOKEN` 时也会使用 GraphQL。可见性设置、令牌权限和缓存都可能影响统计结果。
- 发布图片会公开活跃规律、日期范围、名称和总数。涉及私有项目时，请先检查这些信息是否适合分享。

## 列车是怎样无缝循环的？

打开[交互教程（英文）](https://zichen0116.github.io/commit-coast/railway/)，把列车拖到画面边缘，切换一份和两份车身，观察首尾衔接的效果。页面里有可以下载、修改的精简 SVG 示例。

## 致谢

感谢 [LINUX DO](https://linux.do/) 社区为开发者提供分享开源项目、交流技术经验的空间。

灵感来自 [snk](https://github.com/Platane/snk) 和 [GitHub Profile 3D Contrib](https://github.com/yoshi389111/github-profile-3d-contrib)。项目使用 Codex 开发。生成器使用的 [Fraunces](site/fonts/fraunces-OFL.txt) 和 [DM Sans](site/fonts/dm-sans-OFL.txt) 字体遵循 SIL 开源字体许可证。

[参与贡献](CONTRIBUTING.md) · [反馈问题](https://github.com/zichen0116/commit-coast/issues) · [MIT 许可证](LICENSE)
