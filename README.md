# 语法骨架 · English 18 Weeks / Japanese 20 Weeks

面向中文使用者的自学站：每周只攻一个核心语法现象，按交际表达功能由浅入深排列。站点是 Astro 静态站，课程内容与页面代码分离，方便单独改某一周或以后加第三种语言。

线上地址：<https://feixue837-oss.github.io/B/>

## 本地运行

```bash
npm install
npm run validate
npm run build
npm run preview
```

开发时可用 `npm run dev`。预览和构建后的路径都带 `/B/` 前缀。

## 学习结构

- 英语 18 周，日语 20 周，各分 4 个阶段。
- 每周固定 10 句，功能依次为：基础肯定、否定、疑问、人称/时态变换 ×2、语法叠加 ×2、口语高频、日记第一人称、书面/长句。
- 三条并行轨道：精读骨架、砸听、泛读；外加跟读和日记微输出。
- 进度、掌握勾选、习惯打卡和日记草稿都存在浏览器 `localStorage`，不会上传。

## 课程文档

排序依据、参考书目和公开指南见 [CURRICULUM-RATIONALE.md](CURRICULUM-RATIONALE.md)。

## 解耦数据

语言元数据和每周内容都是独立 JSON：

```text
src/data/
  en/
    meta.json
    weeks/week-01.json … week-18.json
  ja/
    meta.json
    weeks/week-01.json … week-20.json
```

- 改某一周：只编辑对应的 `week-XX.json`。
- 加一周：新增下一个编号的 JSON，并更新该语言 `meta.json` 的 `weeks` 与阶段周次。
- 加第三种语言（例如德语）：新建 `src/data/de/meta.json` 和 `weeks/`，字段与现有语言相同。动态路由会自动生成 `/B/de/` 和各周页面。

每周 JSON 必须包含：

- `rule.whatItDoes` / `howItWorks` / `commonPitfall`
- 恰好 10 句，每句有 `sentence`、`reading`、`translation`、`formTag`、`note`
- `microOutput.shadowingTip` 与 2–3 条 `diaryPrompts`

`npm run validate` 和 `npm run build` 会用同一套字段规则检查全部 38 周。

## GitHub Pages

`.github/workflows/deploy.yml` 在推送到 `main` 后自动构建并发布。仓库 Settings → Pages 的 Source 需设为 **GitHub Actions**。

`astro.config.mjs` 已设置：

- `site: 'https://feixue837-oss.github.io'`
- `base: '/B'`

因此站内链接和静态资源都会落在 `/B/` 下。
