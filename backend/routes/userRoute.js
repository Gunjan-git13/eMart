import express from 'express';
import { changePassword, verifyOTP, login, logout, register, reVerify, verify, forgotPassword } from '../controllers/userController.js';
import { isAuthenticated } from '../middleware/isAuthenticated.js';

const router = express.Router()

router.post('/register', register)
router.post('/verify', verify)
router.post('/reVerify', reVerify)
router.post('/login', login)
router.post('/logout', isAuthenticated, logout)
router.post('/forgotPassword', forgotPassword)
router.post('/verifyOTP/:email', verifyOTP)
router.post('/changePassword/:email', changePassword)

export default router
