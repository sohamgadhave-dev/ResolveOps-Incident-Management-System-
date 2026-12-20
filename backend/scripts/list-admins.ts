import 'dotenv/config';
import mongoose from 'mongoose';
import { parseEnvironment } from '../src/config/env.js';
import { UserModel } from '../src/models/user.js';

const config = parseEnvironment(process.env);

try {
  await mongoose.connect(config.MONGODB_URI);
  const admins = await UserModel.find({ role: 'ADMIN' })
    .select({ name: 1, email: 1, _id: 0 })
    .lean();
  if (admins.length === 0) console.log('No administrator accounts found.');
  else for (const admin of admins) console.log(`${admin.name}: ${admin.email}`);
} finally {
  await mongoose.disconnect();
}
