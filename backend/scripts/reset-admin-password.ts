import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { parseEnvironment } from '../src/config/env.js';
import { registrationSchema } from '../src/services/auth.js';
import { UserModel } from '../src/models/user.js';

const config = parseEnvironment(process.env);
const credentials = registrationSchema.parse({
  name: process.env.ADMIN_NAME ?? 'Administrator',
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});

try {
  await mongoose.connect(config.MONGODB_URI);
  const result = await UserModel.updateOne(
    { email: credentials.email, role: 'ADMIN' },
    { $set: { passwordHash: await bcrypt.hash(credentials.password, 12) } },
  );
  if (result.matchedCount === 0)
    throw new Error('No administrator exists with ADMIN_EMAIL');
  console.log('Administrator password updated.');
} finally {
  await mongoose.disconnect();
}
