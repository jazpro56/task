const express = require('express');
const router = express.Router();
const {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getMonthlySummary,
} = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.route('/').get(getTransactions).post(createTransaction);
router.get('/summary/monthly', getMonthlySummary);
router.route('/:id').put(updateTransaction).delete(deleteTransaction);

module.exports = router;
