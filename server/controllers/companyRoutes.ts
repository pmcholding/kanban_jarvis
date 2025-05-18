import { Router } from "express";
import { 
  getAllCompanies, 
  getCompany, 
  createCompany, 
  updateCompany, 
  deleteCompany 
} from "./companyController";
import { authenticateToken, isAdmin } from "../auth/middleware";

const router = Router();

// Todas as rotas de empresas exigem autenticação
router.use(authenticateToken);

// Rota para listar todas as empresas
router.get("/", getAllCompanies);

// Rota para obter uma empresa específica
router.get("/:id", getCompany);

// Rota para criar uma nova empresa
router.post("/", createCompany);

// Rota para atualizar uma empresa
router.patch("/:id", updateCompany);

// Rota para excluir uma empresa
router.delete("/:id", deleteCompany);

export default router;