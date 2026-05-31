## 1. 架构设计

```mermaid
flowchart TB
    subgraph Frontend["前端 React@18 + Vite"]
        A["Canvas 电解槽可视化"] --> B["模拟引擎（简化模型）"]
        C["参数控制面板"] --> B
        B --> D["实时数据面板"]
        B --> E["槽电压折线图"]
        B --> F["能耗快照组件"]
    end
    subgraph Backend["后端 Express@4"]
        G["/api/snapshots"]
        H["/api/params"]
    end
    subgraph Data["数据层"]
        I["SQLite (better-sqlite3)"]
    end
    F -->|POST| G
    F -->|GET| G
    C -->|GET/PUT| H
    G --> I
    H --> I
```

## 2. 技术说明
- 前端：React@18 + TailwindCSS@3 + Vite + Zustand
- 初始化工具：vite-init（项目已存在）
- 后端：Express@4 + TypeScript (ESM)
- 数据库：SQLite (better-sqlite3)
- 图表：自绘 Canvas 折线图（不引入额外库）

## 3. 路由定义
| 路由 | 用途 |
|------|------|
| / | 模拟主页面（唯一页面） |

## 4. API 定义

### 4.1 保存能耗快照
```
POST /api/snapshots
Request Body: {
  currentKA: number       // 电流 (kA)
  aluminaConc: number     // 氧化铝浓度 (wt%)
  cellVoltage: number     // 槽电压 (V)
  energyKWhPerTon: number // 能耗 (kWh/t-Al)
  aeFrequency: number     // 阳极效应频率 (次/天)
  currentEfficiency: number // 电流效率 (%)
  temperature: number     // 温度 (℃)
}
Response: { id: number, success: boolean }
```

### 4.2 获取快照列表
```
GET /api/snapshots?limit=20
Response: Snapshot[]
```

### 4.3 获取/更新工艺参数
```
GET /api/params
Response: { currentKA: number, aluminaConc: number }

PUT /api/params
Request Body: { currentKA: number, aluminaConc: number }
Response: { success: boolean }
```

### 4.4 TypeScript 类型
```typescript
interface Snapshot {
  id: number
  currentKA: number
  aluminaConc: number
  cellVoltage: number
  energyKWhPerTon: number
  aeFrequency: number
  currentEfficiency: number
  temperature: number
  createdAt: string
}

interface SimulationParams {
  currentKA: number
  aluminaConc: number
}
```

## 5. 服务端架构图

```mermaid
flowchart LR
    A["Router"] --> B["Controller"]
    B --> C["Service"]
    C --> D["Repository (better-sqlite3)"]
    D --> E["SQLite DB"]
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    snapshots {
        int id PK
        real current_kA
        real alumina_conc
        real cell_voltage
        real energy_kWh_per_ton
        real ae_frequency
        real current_efficiency
        real temperature
        text created_at
    }
    params {
        int id PK
        real current_kA
        real alumina_conc
        text updated_at
    }
```

### 6.2 数据定义语言

```sql
CREATE TABLE IF NOT EXISTS snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  current_kA REAL NOT NULL,
  alumina_conc REAL NOT NULL,
  cell_voltage REAL NOT NULL,
  energy_kWh_per_ton REAL NOT NULL,
  ae_frequency REAL NOT NULL,
  current_efficiency REAL NOT NULL,
  temperature REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS params (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  current_kA REAL NOT NULL DEFAULT 300,
  alumina_conc REAL NOT NULL DEFAULT 4,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO params (id, current_kA, alumina_conc)
VALUES (1, 300, 4);
```

## 7. 简化物理模型

### 7.1 槽电压模型
```
U_cell = U_decomp + U_anode + U_cathode + U_bubble + U_ohmic

U_decomp = 1.18V  (氧化铝分解电压，常数)
U_anode = 0.35V   (阳极过电位)
U_cathode = 0.15V  (阴极过电位)
U_bubble = 0.1 + 0.05 * (1 - aluminaConc/8) * (currentKA/300)^0.5  (气泡引起的电压降)
U_ohmic = 1.2 * (currentKA/300)  (欧姆压降，与电流成正比)

阳极效应：当 aluminaConc < 2.0 时触发，额外电压 = 10 + 20*(2-aluminaConc)
```

### 7.2 能耗模型
```
energyKWhPerTon = U_cell * 2980 / currentEfficiency
currentEfficiency = 0.92 - 0.02 * max(0, (4 - aluminaConc)) - 0.001 * max(0, currentKA - 400)
```

### 7.3 阳极效应频率
```
aeFrequency = max(0, 3.5 - 1.2 * aluminaConc)  (次/天)
aluminaConc < 2.0 时频率急剧上升
```

### 7.4 气泡动力学
```
bubbleRate = currentKA / 50  (气泡生成速率，个/秒)
bubbleSize = 3 + 2 * (currentKA / 300) + random(0, 3)  (像素)
气泡上升速度 = 20 + random(0, 10) 像素/秒
阳极效应时：气泡停止上升，在阳极底部聚集并闪烁
```
