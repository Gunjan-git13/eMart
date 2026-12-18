import dns from 'dns';
import mongoose from 'mongoose';



dns.setServers(['8.8.8.8', '8.8.4.4']);

const connectDB = async()=>{
    try{
        await mongoose.connect(`${process.env.MONGO_URI}/eCom`)
        console.log('MongoDB connected successfully');
    }catch (error){
        console.log("MongoDB connection failed:", error);
    }
}

export default connectDB;