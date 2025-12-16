# Project TODO

## 基础设施
- [x] 参数元数据系统 (qwenParams.json)
- [x] 代码知识库 (codeSnippets.json)
- [x] Qwen客户端封装 (qwenClient.ts)
- [x] 学习状态数据库模型

## 后端API
- [x] 文本标注接口 (/api/text/annotate)
- [x] LoRA模拟接口 (/api/lora-sim/simulate)
- [x] 学习引擎-出题接口 (/api/engine/generate-quiz)
- [x] 学习引擎-评估接口 (/api/engine/evaluate-answer)

## 前端组件
- [x] ParameterConsole组件 (参数控制台)
- [x] CodeClassroom组件 (代码教室)
- [x] ParamDetailPanel组件 (参数详情面板)
- [x] 学习中心组件 (练习区)
- [x] LoRA参数控制台组件

## 页面
- [x] 首页/文本标注实验台
- [x] LoRA微调教学页面
- [x] 学习引擎/练习页面

## 文档与配置
- [x] README.md (安装运行说明)
- [x] 全局样式与主题配置
- [ ] 部署到GitHub仓库


## 迭代任务 v2
- [x] 移除音频标注功能（前端Tab、后端API）
- [x] 实现学习引擎后端API：/api/learn/generateQuestion
- [x] 实现学习引擎后端API：/api/learn/submitAnswer
- [x] 实现学习引擎后端API：/api/learn/getState
- [x] 创建learning_states和practice_records数据库表
- [x] 改造前端学习中心页面调用后端API
- [x] 增强代码讲解：本地知识库优先查询
- [x] 增强代码讲解：Qwen动态生成并缓存
- [x] 创建GitHub仓库并部署代码
