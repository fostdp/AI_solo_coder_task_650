import { Router, type Request, type Response } from 'express'
import { getDb } from '../db.js'

const router = Router()

router.get('/', (_req: Request, res: Response): void => {
  try {
    const db = getDb()
    const row = db.prepare('SELECT current_kA, alumina_conc, pole_distance FROM params WHERE id = 1').get() as any

    if (!row) {
      res.status(404).json({ success: false, error: '参数不存在' })
      return
    }

    res.json({
      currentKA: row.current_kA,
      aluminaConc: row.alumina_conc,
      poleDistance: row.pole_distance,
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取参数失败' })
  }
})

router.put('/', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { currentKA, aluminaConc, poleDistance } = req.body

    if (currentKA == null || aluminaConc == null) {
      res.status(400).json({ success: false, error: '缺少必填字段' })
      return
    }

    db.prepare(`
      UPDATE params SET current_kA = ?, alumina_conc = ?, pole_distance = ?, updated_at = datetime('now') WHERE id = 1
    `).run(currentKA, aluminaConc, poleDistance ?? 5.0)

    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false, error: '更新参数失败' })
  }
})

export default router
