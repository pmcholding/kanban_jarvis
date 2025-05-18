import { Router } from 'express';
import { 
  getAllCompanies,
  getCompany,
  createCompany,
  updateCompany,
  deleteCompany
} from './companyController';
import { authenticateToken, isAdmin } from '../auth/middleware';

const companyRouter = Router();

// Todas as rotas de empresa são protegidas e exigem autenticação de administrador
companyRouter.use(authenticateToken, isAdmin);

// Rotas para gerenciamento de empresas
companyRouter.get('/', getAllCompanies);
companyRouter.get('/:id', getCompany);
companyRouter.post('/', createCompany);
companyRouter.put('/:id', updateCompany);
companyRouter.delete('/:id', deleteCompany);

export default companyRouter;