import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { parseEnvironment } from '../src/config/env.js';
import { registrationSchema } from '../src/services/auth.js';
import { UserModel } from '../src/models/user.js';

const config = parseEnvironment(process.env);
const data = registrationSchema.parse({
  name: process.env.ADMIN_NAME ?? 'Administrator',
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
try {
  await mongoose.connect(config.MONGODB_URI);
  if (await UserModel.exists({ role: 'ADMIN' }))
    throw new Error('An administrator already exists');
  await UserModel.create({
    name: data.name,
    email: data.email,
    passwordHash: await bcrypt.hash(data.password, 12),
    role: 'ADMIN',
    isActive: true,
    tokenVersion: 0,
  });
  console.log('Administrator created.');
} finally {
  await mongoose.disconnect();
}
