import nodemailer from 'nodemailer';
import 'dotenv/config'

export const verifyEmail = async (token, email) => {
    
    const transporter = nodemailer.createTransport({
        service : 'gmail',
        auth : {
            user : process.env.MAIL_USER,
            pass : process.env.MAIL_PASS
        }
    });


    const mailConfigurations = {
        from : process.env.MAIL_USER,
        to : email,

        subject : 'Email Verification',

        text : `Hi! There, you have recently visited our website and entered your email. Please follow the given link to verify your Email http://localhost:5173/verify/${token} Thanks`
    };

    try {
    const info = await transporter.sendMail(mailConfigurations);
    console.log('Email Sent Successfully');
    console.log(info);
} catch (error) {
    console.log("Email sending failed:", error.message);
}
}

