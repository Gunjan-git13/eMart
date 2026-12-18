import {user as User} from "../models/userModel.js";
import bcrypt from "bcryptjs";
import jwt from 'jsonwebtoken';
import { verifyEmail } from "../emailVerify/verifyEmail.js";
import { Session } from "../models/sessionModel.js";
import { sendOTPMail } from "../emailVerify/sendOTPMail.js"

export const register = async(req, res)=>{
    try{
        const {firstName, lastName, email, password} = req.body;
        if(!firstName || !lastName || !email || !password){
            return res.status(400).json({
                success:false,
                message:'All fields are required'
            })
        }
        const user = await User.findOne({email})
        if(user){
            return res.status(400).json({
                success:false,
                message:"User already exists"
            })
        }
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser =await User.create({
            firstName,
            lastName,
            email,
            password: hashedPassword
        })
        const token = jwt.sign({id : newUser._id}, process.env.SECRET_KEY, {expiresIn : '10m'})
        await verifyEmail(token, email); //Send email here
        newUser.token = token
        await newUser.save()
        return res.status(201).json({
            success:true,
            message:'User registered successfully',
            user:newUser
        })
    }catch (error){
        return res.status(500).json({
            success:false,
            message:error.message
        })
    }
}

export const verify =  async(req, res)=>{
    try {
        const authHeader = req.headers.authorization
        if(!authHeader || !authHeader.startsWith("Bearer " )){
            return res.status(400).json ({
                success:false,
                message : 'Authorization token is missing or invalid'
            })
        } 

        const token = authHeader.split(" ")[1] // [Bearer, fch89er9ue8freh8]
        let decoded
        try {
            decoded = jwt.verify(token, process.env.SECRET_KEY)
        } catch (error) {
            if(error.name === "TokenExpiredError"){
                return res.status(400).json({
                    success : false,
                    message : "The registration token has expired"
                })
            }
            return res.status(400).json({
                success : false,
                message : "Token Verificatin failed"
            })
        } 
        const user = await User.findById(decoded.id)
        if(!user) {
            return res.status(400).json({
                success : false,
                message : 'User not found.'
            })
        }  
        user.token = null
        user.isVerified = true
        await user.save()
        return res.status(200).json({
            success : true,
            message : "Email Verified Successfully !"
        })
    } catch (error) {
        res.status(500).json ({
            success : false,
            message : error.message
        })
    }
}

export const reVerify = async(req, res) => {
    try {
        const {email} = req.body;
        const user = await User.findOne({ email })
        if (!user) {
            return res.status(400).json({
                success : false,
                message : "User not found."
            })
        }
        const token = jwt.sign({ id: user._id }, process.env.SECRET_KEY, { expiresIn: '10m' });
        verifyEmail(token, email) //send email here
        user.token = token
        await user.save()
        return res.status(200).json({
            success : true,
            message : "Verification email sent again successfully !",
            token : user.token
        })
    } catch (error) {
        return res.status(500).json({
            success : false,
            message : error.message
        })
    }
}

export const login = async(req, res) => {
    try {
        const {email, password} = req.body;
        if(!email || !password) {
            return res.status(400).json ({
                success : false,
                message : 'All fields are required'
            })
        }
        const exisitingUser = await User.findOne({email})
        if(!exisitingUser) {
            return res.status(400).json({
                sucess : false,
                message : "User not exists"
            })
        }
        const isPasswordValid = await bcrypt.compare(password, exisitingUser.password)
        if(! isPasswordValid) {
            return res.status(400).json({
                sucess : false,
                message : 'Invalid Credentials'
            })
        }
        if(exisitingUser.isVerified === false) {
            return res.status(400).json({
                success : false,
                message : "verify your account then Login"
            })
        }

        //generate tokrn
        const accessToken = jwt.sign({id:exisitingUser._id}, process.env.SECRET_KEY, {expiresIn : '10d'})
        const refreshToken = jwt.sign({id:exisitingUser._id}, process.env.SECRET_KEY, {expiresIn : '30d'})

        exisitingUser.isLoggedIn = true
        await exisitingUser.save()

        // Check for existing session and delate it
        const existingSession = await Session.findOne({userId : exisitingUser._id})
        if(existingSession){
            await Session.deleteOne({userId : exisitingUser._id})
        }


        // Create a new session


        await Session.create({userId : exisitingUser._id})
        return res.status(200).json({
            success : true,
            message : `Welcome back ${exisitingUser.firstName}`,
            user : exisitingUser,
            accessToken,
            refreshToken
        })
    } catch(error) {
        res.status(500).json({
            success : false,
            message : error.message
        })
    }
}

export const logout =  async(req, res) => {
    try {
        const userId = req.id
        await Session.deleteMany({userId : userId})
        await User.findByIdAndUpdate(userId, {isLoggedIn : false})
        return res.status(200).json ({
            success : true,
            message : 'User logged out successfully'
        })
    } catch (error) {
        return res.status(500).json({
            success : false,
            message: error.message
        })
    }
}

export const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email })
        if(!user) {
            return res.status(400).json({
                message : "User not  found"
            })
        }
        const otp = Math.floor(100000 + Math.random()*900000).toString()
        const otpExpiry = new Date(Date.now() + 10*60*1000 ) //10 mins
        user.otp =  otp
        user.otpExpiry = otpExpiry

        await user.save()
        await sendOTPMail(otp, email)

        return res.status(200).json({
            success : true,
            message : 'OTP sent to email successfully !'
        })

    } catch (error) {
        return res.status(500).json ({
            success : false,
            message : error.message
        })
    }
}

export const verifyOTP = async(req, res) => {
    try {
        const { otp } =  req.body;
        const email = req.params.email
        if(!otp) {
            return res.status(400).json({
                success : false,
                message : 'OTP is required'
            })
        }
        const user = await User.findOne({ email })
        if(!user) {
            return res.status(400).json({
                success : false,
                message : "User not founf"
            })
        }
        if(!user.otp || !user.otpExpiry ) {
            return res.status(400).json({
                success : false,
                message : 'OTP is not generated or already verified'
            })
        }
        if(user.otpExpiry < new Date()) {
            return res.status(400).json({
                success : false,
                message : 'OTP has expired please request a new one'
            })
        }
        if(otp !== user.otp) {
            return res.status(400).json ({
                success : false,
                message : 'Invalid OTP'
            })
        }
        user.otp = null 
        user.otpExpiry = null
        await user.save()
        return res.status(200).json({
            success : true,
            message : "OTP verified successfully !"
        })
    } catch (error) {
        return res.status(500).json({
            success : false,
            message : error.message
        })
    }
}

export const changePassword = async(req, res) => {
    try {
        const { newPassword, confirmPassword } = req.body;
        const { email } = req.params
        const user = await User.findOne({ email })
        if(!user) {
            return res.status(400).json ({
                success : false,
                message : "User not found"
            })
        }
        if(!newPassword || !confirmPassword || newPassword !== confirmPassword){
            return res.status(400).json({
                success : false,
                message : "Password do not match"
            })
        }
        const hashedPassword = await bcrypt.hash(newPassword, 10)
        user.password = hashedPassword
        await user.save()
        return res.status(200).json({
            success : true,
            message : "Password changed successfully !"
        })
    } catch (error) {
        return res.status(500).json({
            success : false,
            message : error.message
        })
    }
}