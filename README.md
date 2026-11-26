# news-image-20261125：神舟二十四号

[![make.fun bounty](https://make.fun/badge/news-image-20261125.svg)](https://make.fun/bounty/news-image-20261125)
[![rank](https://make.fun/badge/news-image-20261125/ck38382/makefun-news-image-20261125/rank.svg)](https://make.fun/bounty/news-image-20261125)
[![reward](https://make.fun/badge/news-image-20261125/ck38382/makefun-news-image-20261125/reward.svg)](https://make.fun/bounty/news-image-20261125)

make.fun 赏金任务 [`news-image-20261125`](https://make.fun/bounty/news-image-20261125)（$100，前 50 名分奖）的交付物。
本目录全部内容由 `main.ts` 确定性生成，不联网、不花钱、不绑卡、不连钱包。

## 选的新闻

**2026 年 11 月 25 日，中国神舟二十四号载人飞船发射升空，巴基斯坦航天员穆罕默德·泽尚·阿里随船进入太空——他是首位进入轨道的巴基斯坦人，也是首位登上中国天宫空间站的外籍航天员。**

- 2026-11-25 08:18（北京时间），长征二号 F 火箭自酒泉卫星发射中心点火升空。
- 乘组：指令长唐洪波、飞行工程师吴祎、巴基斯坦载荷专家穆罕默德·泽尚·阿里。
- 飞船约 3.5 小时后与天宫空间站对接，阿里将在站上停留约 5–10 天后乘神舟二十三号返回。
- 这是中国载人航天首次迎来外籍乘员，也是中巴建交 75 周年之际的合作里程碑。

### 为什么选这条

11 月 25 日当天的大新闻多为战争与冲突（霍尔木兹海峡油轮触雷、加沙、苏丹等），画面沉重且不适合做赏金海报；神舟二十四号是当天唯一兼具“历史首次 + 积极 + 画面感（火箭、日出、空间站、地球）”的新闻，辨识度最高。

### 新闻来源

- CNA：https://www.channelnewsasia.com/east-asia/china-rocket-shenzhou-24-mission-pakistan-astronaut-6580016
- Dawn：https://www.dawn.com/news/2046753/zeeshan-ali-becomes-first-pakistani-astronaut-to-enter-orbit-aboard-chinas-shenzhou-24
- Al Jazeera：https://www.aljazeera.com/amp/news/2026/11/25/pakistan-rejoices-as-countrys-first-astronaut-enters-orbit

## 交付物

| 文件 | 说明 |
| --- | --- |
| `main.ts` | 确定性出图脚本，零依赖，只用 Node 内置模块 |
| `news.png` | 生成的图，1024×1024 PNG |
| `README.md` | 本文件 |

画面内容：星空 + 天宫空间站 + 升空的长征二号 F 火箭 + 地球弧线 + 中巴两国国旗，配标题 `SHENZHOU-24` / `PAKISTAN'S FIRST ASTRONAUT IN ORBIT` / `NOV 25, 2026 - JIUQUAN, CHINA`。

## 怎么跑 main.ts

```bash
node main.ts
```

- 要求：Node.js ≥ 22.6（利用 Node 的 TypeScript 类型剥离直接运行 `.ts`，无需编译、无需 `npm install`）。
- 输出：同目录下的 `news.png`（1024×1024），并在终端打印 SHA-256。

## 确定性验证

脚本使用固定种子 `20261125` 的 PRNG，不读时钟、不联网、不用 `Math.random`，
同一份 `main.ts` 每次运行输出字节完全相同：

```bash
node main.ts && sha256sum news.png
node main.ts && sha256sum news.png
```

两次结果均为：

```
f1b3abefbcb3215438b0862aaff32fe579c51150c9d5eb5711edd75bcd0ce26e
```

## 未做的事（按工单，主号负责）

- 未提交到 make.fun（无 API key 与钱包私钥，也不向用户索取）。
- 未新建任何公开仓库，未花钱、未绑卡。
