---
title: GRPO 原理与公式推导
tags:
  - reinforcement-learning
  - GRPO
clipper: authored-functional-demo
cssclasses: [chatgpt-rich-clip]
---

# GRPO：把奖励变成组内相对优势

**手写功能示例，非 ChatGPT 剪藏结果。** 这是一篇可编辑的教学笔记。标题、正文、公式、表格和双链都是原生 Markdown；只有复杂图文和交互实验使用内联富文本块。禁用插件时，本段与下方公式仍然可读。

> 交互需先审阅脚本，再运行命令「Rich Renderer: Trust rich blocks in current note」，然后重新打开笔记。该命令只信任当前内容的精确摘要。本示例无需联网，也不依赖外部 HTML 文件。

## 1. 从一组回答开始

同一提示词 $x$ 采样 $G$ 个回答，奖励分别为 $r_1,\ldots,r_G$。下图将结构图与解释并排放置；窄屏自动折为单列。

```rich-html
<!DOCTYPE html><html><head><style>body{margin:0;font:15px/1.6 system-ui;color:var(--rich-text,#222222)}.layout{display:grid;grid-template-columns:1.2fr 1fr;gap:20px}.card{border:1px solid var(--rich-border,#dce2ef);padding:20px;border-radius:14px;background:transparent}h3{margin:0 0 12px;font-size:17px}svg{width:100%;height:auto}text{fill:var(--rich-text,#222222);font:14px system-ui}rect{fill:var(--rich-surface,#fafafa);stroke:var(--rich-accent,#5d6d7e)}@media(max-width:560px){.layout{grid-template-columns:1fr}}</style></head><body><div class="layout"><section class="card"><h3>策略网络 · 一问多答</h3><svg viewBox="0 0 420 190" role="img" aria-label="提示词到策略网络到四组回答，再计算组内优势"><path d="M90 95H140M260 95H310" stroke="#5d6d7e" stroke-width="2"/><rect x="5" y="65" width="85" height="60" rx="10"/><text x="20" y="100">Prompt x</text><rect x="140" y="50" width="120" height="90" rx="10"/><text x="155" y="90">Policy πθ</text><text x="154" y="115">共享参数</text><rect x="310" y="25" width="105" height="140" rx="10"/><text x="325" y="60">y₁ → r₁</text><text x="325" y="90">y₂ → r₂</text><text x="325" y="120">y₃ → r₃</text><text x="325" y="150">y₄ → r₄</text></svg></section><section class="card"><h3>组内比较，保留学习信号</h3><p>同一问题采样 G 个回答，由奖励函数打分，再用组内统计量构造相对优势。</p><p><strong>阅读提示：</strong>此图仅展示 Advantage 归一化。完整 GRPO 还包含策略比率、裁剪和可能的 KL 项。</p></section></div></body></html>
```

## 2. 计算组内统计量

均值表示本组奖励的平均水平：

$$
\mu=\frac{1}{G}\sum_{i=1}^{G}r_i
$$

这里使用总体标准差，分母是 $G$，不是 $G-1$：

$$
\sigma=\sqrt{\frac{1}{G}\sum_{i=1}^{G}(r_i-\mu)^2}
$$

将每个奖励减去均值，再除以标准差与稳定项之和：

$$
A_i=\frac{r_i-\mu}{\sigma+\epsilon}
$$

$r_i$ 是第 $i$ 个回答的奖励；$G$ 是组大小；$\epsilon>0$ 防止除零。$A_i>0$ 表示高于组内平均水平。这里讲解的是 GRPO 中的优势构造，并未把它等同于完整训练目标。

初始奖励为 $[1,2,3,4]$ 时，$\mu=2.5$，$\sigma=\sqrt{1.25}\approx1.1180$，优势约为 $[-1.342,-0.447,0.447,1.342]$。

## 3. 亲手改变一项奖励

```rich-html
<!DOCTYPE html><html><head><meta charset="utf-8"><style>
 :root{--rich-text:#243046;--rich-surface:#f3f5fb;--rich-border:#dce2ef;--rich-accent:#5872db}body{margin:0;font:15px/1.6 system-ui;color:var(--rich-text)}.lab{border:1px solid var(--rich-border);border-radius:18px;padding:24px;background:var(--rich-surface)}.eyebrow{font-size:11px;text-transform:uppercase;letter-spacing:.16em;color:var(--rich-accent)}h2{font-size:22px;margin:6px 0 16px}.tabs{display:flex;gap:8px;margin-bottom:20px}.tabs button,button,select{border:1px solid var(--rich-border);border-radius:8px;background:transparent;color:inherit;padding:8px 12px;cursor:pointer}.tabs [aria-selected=true]{background:var(--rich-accent);color:white}.controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px 24px}label{display:flex;align-items:center;gap:12px}input[type=range]{width:100%;accent-color:var(--rich-accent);min-height:32px}output{font-variant-numeric:tabular-nums;min-width:40px}.stats{display:flex;gap:28px;flex-wrap:wrap;margin:20px 0}.stats strong{display:block;font-size:26px}svg{width:100%;height:auto;display:block}text{fill:currentColor;font:12px system-ui}.bar{fill:var(--rich-accent)}.negative{fill:#d67b62}[hidden]{display:none!important}.caption{font-size:12px;opacity:.75}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid var(--rich-border);padding:10px;text-align:right}th:first-child,td:first-child{text-align:left}details{margin-top:20px}summary{cursor:pointer} @media(max-width:420px){.lab{padding:16px}.stats{gap:16px}}
 </style></head><body><section class="lab"><div class="eyebrow">Interactive notebook · GRPO</div><h2>奖励如何变成相对优势？</h2><div class="tabs" role="tablist" aria-label="展示方式"><button role="tab" id="chart-tab" aria-controls="chart-panel" aria-selected="true">Advantage 图</button><button role="tab" id="data-tab" aria-controls="data-panel" aria-selected="false">数值与推导</button></div><div class="controls"><label>r1<input aria-label="Reward 1" type="range" min="-10" max="10" step="0.1" value="1"><output id="reward-0">1.0</output></label><label>r2<input aria-label="Reward 2" type="range" min="-10" max="10" step="0.1" value="2"><output id="reward-1">2.0</output></label><label>r3<input aria-label="Reward 3" type="range" min="-10" max="10" step="0.1" value="3"><output id="reward-2">3.0</output></label><label>r4<input aria-label="Reward 4" type="range" min="-10" max="10" step="0.1" value="4"><output id="reward-3">4.0</output></label></div><div class="stats"><div>组内均值 μ<strong id="mean"></strong></div><div>总体标准差 σ<strong id="std"></strong></div><div>Σ Aᵢ<strong id="sum"></strong></div></div><div id="chart-panel" role="tabpanel" aria-labelledby="chart-tab"><svg id="chart" role="img" aria-label="各回答的 Advantage 柱状图" viewBox="0 0 600 240"><line x1="10" x2="590" y1="115" y2="115" stroke="currentColor" opacity=".25"/><rect class="bar" id="bar-0" x="30" width="70" y="115" height="0" rx="4"/><text id="value-0" x="30" y="220"></text><rect class="bar" id="bar-1" x="165" width="70" y="115" height="0" rx="4"/><text id="value-1" x="165" y="220"></text><rect class="bar" id="bar-2" x="300" width="70" y="115" height="0" rx="4"/><text id="value-2" x="300" y="220"></text><rect class="bar" id="bar-3" x="435" width="70" y="115" height="0" rx="4"/><text id="value-3" x="435" y="220"></text></svg><p class="caption">零轴上方为正优势，下方为负优势；所有回答共享同一组均值与标准差。</p></div><div id="data-panel" role="tabpanel" aria-labelledby="data-tab" hidden><table><thead><tr><th>回答</th><th>rᵢ</th><th>rᵢ − μ</th><th>Aᵢ</th></tr></thead><tbody id="rows"></tbody></table><details><summary>为什么修改一个 Reward，所有柱子都会变化？</summary><p>μ 和 σ 都由整组奖励计算，所以每个 Aᵢ 都受到影响。这是组内相对比较，不是单独缩放一个回答的奖励。</p><p>当所有奖励相同时，标准差为 0；ε 保证分母非零，此时每个优势为 0。</p></details></div><div class="controls"><label>ε <select id="epsilon"><option value="0.000001">10⁻⁶</option><option value="0.01">0.01</option><option value="0.1">0.1</option></select></label><label><input type="checkbox" id="labels" checked> 显示图中数值</label><button id="grpo-reset">重置奖励</button></div></section><script>
 (()=>{const initial=[1,2,3,4];const sliders=[...document.querySelectorAll('input[type=range]')];const el=id=>document.getElementById(id);function update(){const rewards=sliders.map(s=>Number(s.value));const mean=rewards.reduce((a,b)=>a+b,0)/rewards.length;const std=Math.sqrt(rewards.reduce((a,b)=>a+(b-mean)**2,0)/rewards.length);const adv=rewards.map(r=>(r-mean)/(std+Number(el('epsilon').value)));el('mean').textContent=mean.toFixed(4);el('std').textContent=std.toFixed(4);el('sum').textContent=adv.reduce((a,b)=>a+b,0).toFixed(4);rewards.forEach((r,i)=>{el('reward-'+i).textContent=r.toFixed(1);const a=adv[i],h=Math.abs(a)*Math.min(48,95/Math.max(...adv.map(Math.abs),1));const bar=el('bar-'+i);bar.setAttribute('height',String(h));bar.setAttribute('y',String(a>=0?115-h:115));bar.setAttribute('class',a<0?'bar negative':'bar');el('value-'+i).textContent=el('labels').checked?'A'+(i+1)+' '+a.toFixed(3):'';});el('rows').replaceChildren(...rewards.map((r,i)=>{const tr=document.createElement('tr');[i+1,r.toFixed(2),(r-mean).toFixed(4),adv[i].toFixed(4)].forEach(v=>{const td=document.createElement('td');td.textContent=String(v);tr.append(td)});return tr}));}document.addEventListener('input',update);el('epsilon').addEventListener('change',update);el('grpo-reset').addEventListener('click',()=>{sliders.forEach((s,i)=>s.value=String(initial[i]));update()});const tabs=[...document.querySelectorAll('[role=tab]')];function select(i){tabs.forEach((t,j)=>{t.setAttribute('aria-selected',String(i===j));t.tabIndex=i===j?0:-1;el(t.getAttribute('aria-controls')).hidden=i!==j;})}tabs.forEach((t,i)=>{t.addEventListener('click',()=>select(i));t.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const n=1-i;select(n);tabs[n].focus()}})});select(0);update();})();
 </script></body></html>
```

## 4. 与其他优势估计方式比较

| 方法 | 基准 | 是否需要价值网络 |
|---|---|---|
| REINFORCE | 可选 baseline | 不一定 |
| PPO + GAE | 状态价值估计 | 常见实现需要 |
| GRPO 组内归一化 | 同一提示词的组内统计量 | 此优势构造不需要 |

## 5. 观察不变量

```rich-html
<html><head><style>body{font:14px/1.6 system-ui;color:var(--rich-text,#222222);margin:0}table{width:100%;border-collapse:collapse;border:1px solid var(--rich-border,#dce2ef)}th,td{padding:14px;border-bottom:1px solid var(--rich-border,#dce2ef);text-align:left}thead{background:transparent}.accent{color:var(--rich-accent,#5d6d7e)}</style></head><body><table><thead><tr><th rowspan="2">观察对象</th><th colspan="2">组内奖励变化</th></tr><tr><th>共同平移</th><th>单项改变</th></tr></thead><tbody><tr><td>均值 μ</td><td>跟随平移</td><td>变化</td></tr><tr><td>标准差 σ</td><td>保持不变</td><td>通常变化</td></tr><tr><td class="accent">归一化优势</td><td>保持不变</td><td>整组联动</td></tr></tbody></table></body></html>
```

## 个人笔记

- 相关概念：[[PPO]]、[[REINFORCE]]、[[条件期望]]。
- 试验：把所有奖励调成相等，观察标准差与 Advantage。
- 思考：当奖励有异常值时，整组的归一化结果会怎样改变？

这里可以继续写自己的理解，不影响上方交互组件。
