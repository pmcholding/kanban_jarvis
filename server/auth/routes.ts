import { Router } from 'express';
import { login, register, getProfile } from './controller';
import { authenticateToken } from './middleware';

const router = Router();

// Rota para login
router.post('/login', login);

// Rota para registro
router.post('/register', register);

// Rota para obter perfil
router.get('/profile', authenticateToken, getProfile);

export default router;