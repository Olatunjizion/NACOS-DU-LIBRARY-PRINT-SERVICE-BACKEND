import { drizzle } from 'drizzle-orm/neon-http';
import env from '../config/env';
import { relations } from './schemas';

const db = drizzle(env.DATABASE_URL , { relations });


export default db