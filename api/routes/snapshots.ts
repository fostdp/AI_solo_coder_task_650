import { Router, type Request, type Response } from 'express'
import { getDb } from '../db.js'

const router = Router()

router.post('/', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const {
      currentKA,
      aluminaConc,
      poleDistance,
      cellVoltage,
      energyKWhPerTon,
      aeFrequency,
      aeEventCount,
      isAnodeEffect,
      currentEfficiency,
      temperature,
    } = req.body

    if (
      currentKA == null ||
      aluminaConc == null ||
      cellVoltage == null ||
      energyKWhPerTon == null ||
      aeFrequency == null ||
      currentEfficiency == null ||
      temperature == null
    ) {
      res.status(400).json({ success: false, error: '缺少必填字段' })
      return
    }

    const stmt = db.prepare(`
      INSERT INTO snapshots (current_kA, alumina_conc, pole_distance, cell_voltage, energy_kWh_per_ton, ae_frequency, ae_event_count, is_anode_effect, current_efficiency, temperature)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    const result = stmt.run(
      currentKA,
      aluminaConc,
      poleDistance ?? 5.0,
      cellVoltage,
      energyKWhPerTon,
      aeFrequency,
      aeEventCount ?? 0,
      isAnodeEffect ? 1 : 0,
      currentEfficiency,
      temperature
    )

    res.status(201).json({ id: result.lastInsertRowid, success: true })
  } catch (error) {
    res.status(500).json({ success: false, error: '保存快照失败' })
  }
})

router.get('/', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)

    const rows = db.prepare(`
      SELECT id, current_kA, alumina_conc, pole_distance, cell_voltage, energy_kWh_per_ton, ae_frequency, ae_event_count, is_anode_effect, current_efficiency, temperature, created_at
      FROM snapshots
      ORDER BY created_at DESC
      LIMIT ?
    `).all(limit)

    const snapshots = rows.map((row: any) => ({
      id: row.id,
      currentKA: row.current_kA,
      aluminaConc: row.alumina_conc,
      poleDistance: row.pole_distance,
      cellVoltage: row.cell_voltage,
      energyKWhPerTon: row.energy_kWh_per_ton,
      aeFrequency: row.ae_frequency,
      aeEventCount: row.ae_event_count,
      isAnodeEffect: row.is_anode_effect === 1,
      currentEfficiency: row.current_efficiency,
      temperature: row.temperature,
      createdAt: row.created_at,
    }))

    res.json(snapshots)
  } catch (error) {
    res.status(500).json({ success: false, error: '获取快照列表失败' })
  }
})

router.delete('/:id', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const id = Number(req.params.id)
    const result = db.prepare('DELETE FROM snapshots WHERE id = ?').run(id)

    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '快照不存在' })
      return
    }

    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false, error: '删除快照失败' })
  }
})

export default router
