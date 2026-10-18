import { Router } from 'express'
import { validate } from '../middlewares/validate.js'
import { authenticate } from '../middlewares/authenticate.js'
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../schemas/auth.schemas.js'
import {
  register,
  login,
  logout,
  forgotPassword,
  resetPassword,
} from '../controllers/auth.controller.js'

export const authRoutes = Router()

authRoutes.post('/register', validate(registerSchema), register)
authRoutes.post('/login', validate(loginSchema), login)
authRoutes.post('/logout', authenticate, logout)
authRoutes.post('/forgot-password', validate(forgotPasswordSchema), forgotPassword)
authRoutes.post('/reset-password', validate(resetPasswordSchema), resetPassword)
