const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const { withTransaction, grantStarterCreditOnce } = require('../services/creditService');

const main = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be configured before running the starter-credit migration');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const users = await User.find({ starterCreditGranted: { $ne: true } }).select('_id').lean();
  let granted = 0;

  for (const user of users) {
    const didGrant = await withTransaction((session) => grantStarterCreditOnce(user._id, session));
    if (didGrant) granted += 1;
  }

  console.log(`Starter-credit migration complete; granted ${granted} credit(s).`);
};

main()
  .catch((error) => {
    console.error('Starter-credit migration failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
