import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkJwtSecret } from './utils/security.js';

dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env') });

export const PORT = Number(process.env.PORT) || 5000;
export const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const jwt = checkJwtSecret(process.env.JWT_SECRET, process.env.NODE_ENV);
if (jwt.message) console[jwt.fatal ? 'error' : 'warn'](`${jwt.fatal ? '' : '⚠  '}${jwt.message}`);
if (jwt.fatal) process.exit(1);
