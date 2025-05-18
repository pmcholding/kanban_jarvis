import { Router } from 'express';
import { register, login, getProfile } from './controller';
import { authenticateToken, isAdmin } from './middleware';

const authRouter = Router();

// Rota para registro de administrador (pode ser protegida em produção)
authRouter.post('/register', register);

// Rota para login
authRouter.post('/login', login);

// Rota para obter perfil do administrador logado
authRouter.get('/profile', authenticateToken, isAdmin, getProfile);

export default authRouter;