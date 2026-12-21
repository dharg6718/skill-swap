const express = require('express');
const { getMyCredits } = require('../controllers/creditController');
const { protect, activeUser } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, activeUser, getMyCredits);

module.exports = router;
