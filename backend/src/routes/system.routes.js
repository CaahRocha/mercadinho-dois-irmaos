const express = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { backupNow } = require('../database/connection');
const { updateSystem, logUpdate } = require('../services/update.service');

const router = express.Router();

router.post('/update', authenticate, authorize('admin'), async (req, res) => {
  try {
    const result = await updateSystem({ backup: () => backupNow('antes-atualizar') });
    res.json({
      success: true,
      message: 'Sistema atualizado. Feche e abra pelo INICIAR.bat para usar a versão nova.',
      ...result
    });
  } catch (error) {
    logUpdate(`Atualização falhou: ${error.message}`);
    res.status(500).json({ error: true, message: error.message });
  }
});

router.post('/backup', authenticate, authorize('admin'), (req, res) => {
  try {
    const backupPath = backupNow('manual');
    res.json({ success: true, backupPath });
  } catch (error) {
    res.status(500).json({ error: true, message: error.message });
  }
});

module.exports = router;
