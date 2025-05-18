import { Router } from "express";
import { login, register, getProfile } from "./controller";
import { authenticateToken } from "./middleware";

const router = Router();

// Rota para login
router.post("/login", login);

// Rota para registro (apenas para o primeiro administrador, depois desabilitar)
router.post("/register", register);

// Rota para obter perfil (protegida por token)
router.get("/profile", authenticateToken, getProfile);

export default router;