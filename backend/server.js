// backend/server.js
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import bodyParser from "body-parser";
import twilio from "twilio";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 5001;

// Fix __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "../frontend")));

// Twilio Setup
const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH);

// In-memory store for responses
let alertResponses = {};

// Panic POST route
app.post("/panic", async (req,res) => {
    const { name, lat, lng } = req.body;
    if (!name || !lat || !lng) {
        return res.status(400).json({ error: "Missing required fields" });
    }

    const alertId = Date.now().toString();
    alertResponses[alertId] = { status: "Pending", responder: null };

    const responseLink = `http://localhost:${PORT}/response.html?alertId=${alertId}&phone=${process.env.EMERGENCY_PHONE}`;

    try {
        await client.messages.create({
            body: `🚨 PANIC ALERT from ${name}! Location: https://www.google.com/maps?q=${lat},${lng} — Please respond here: ${responseLink}`,
            from: process.env.TWILIO_PHONE,
            to: process.env.EMERGENCY_PHONE
        });

        res.json({ status: "Alert sent", alertId });
    } catch (err) {
        console.error("❌ SMS Error:", err);
        res.status(500).json({ error: "Failed to send SMS" });
    }
});

// Record response
app.post("/respond", async (req, res) => {
    const { alertId, responder, to, message } = req.body;

    if (!alertId || !responder || !to || !message) {
        return res.status(400).json({ error: "Missing required fields" });
    }

    // Ensure alertResponses exists
    if (!alertResponses[alertId]) {
        alertResponses[alertId] = {};
    }
    alertResponses[alertId] = { status: "Responded", responder };

    try {
        await client.messages.create({
            from: process.env.TWILIO_PHONE,
            to: to || process.env.EMERGENCY_PHONE, // ✅ fixed
            body: message
        });

        console.log(`✅ SMS sent to ${to || process.env.EMERGENCY_PHONE}`);
        res.json({ success: true });
    } catch (err) {
        console.error("❌ Failed to send SMS:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});


// Get alert status
app.post('/send-alert', async (req, res) => {
    const { latitude, longitude } = req.body;
    const to = process.env.ALERT_PHONE; // Set your emergency contact in .env

    if (!to) {
        return res.status(400).json({ error: 'No recipient phone number set' });
    }

    try {
        const message = await twilioClient.messages.create({
            body: `🚨 Emergency! Location: https://www.google.com/maps?q=${latitude},${longitude}`,
            from: process.env.TWILIO_PHONE,
            to: to
        });
        res.json({ success: true, sid: message.sid });
    } catch (error) {
        console.error('SMS Error:', error);
        res.status(500).json({ error: 'Error sending alert!' });
    }
});


app.listen(PORT, () => {
    console.log(`✅ Server running at http://localhost:${PORT}`);
});
