import { Router } from 'express';
import { authenticateToken, isAdmin } from '../auth/middleware';
import { 
  getAllCompanies, 
  getCompany, 
  createCompany, 
  updateCompany, 
  deleteCompany 
} from './companyController';

const router = Router();

// Todas as rotas de empresas requerem autenticação
router.use(authenticateToken);
router.use(isAdmin);

// Rotas para gerenciamento de empresas
router.get('/', getAllCompanies);
router.get('/:id', getCompany);
router.post('/', createCompany);
router.patch('/:id', updateCompany);
router.delete('/:id', deleteCompany);

export default router;